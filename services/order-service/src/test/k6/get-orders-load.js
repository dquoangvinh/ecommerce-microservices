/**
 * K6 Load Test - Get Orders API
 *
 * Tests the read endpoints under various load conditions:
 * - GET /api/v1/orders/{orderId}
 * - GET /api/v1/orders/my-orders
 * - GET /api/v1/orders/my-stats
 *
 * Usage:
 *   k6 run get-orders-load.js
 *   k6 run -e SCENARIO=load get-orders-load.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { config, thresholds, scenarios, getHeaders, generateCreateOrderRequest, randomUUID } from './config.js';

// Custom metrics
const getOrderDuration = new Trend('get_order_duration', true);
const getMyOrdersDuration = new Trend('get_my_orders_duration', true);
const getStatsDuration = new Trend('get_stats_duration', true);
const readSuccess = new Rate('read_success');
const readErrors = new Counter('read_errors');

// Store created order IDs for reading
const createdOrderIds = [];

const selectedScenario = __ENV.SCENARIO || 'smoke';

export const options = {
    scenarios: {
        [selectedScenario]: scenarios[selectedScenario],
    },
    thresholds: {
        ...thresholds,
        'get_order_duration': ['p(95)<300'],     // Get by ID should be fast
        'get_my_orders_duration': ['p(95)<500'], // List might be slower
        'get_stats_duration': ['p(95)<200'],     // Stats should be cached
        'read_success': ['rate>0.99'],           // 99% success for reads
    },
};

export function setup() {
    console.log(`Starting Get Orders Load Test`);
    console.log(`Base URL: ${config.baseUrl}`);
    console.log(`Scenario: ${selectedScenario}`);

    // Create some orders for testing read operations
    const orderIds = [];
    const headers = getHeaders();

    console.log('Creating test orders...');
    for (let i = 0; i < 10; i++) {
        const payload = JSON.stringify(generateCreateOrderRequest());
        const response = http.post(`${config.baseUrl}/api/v1/orders`, payload, { headers });

        if (response.status === 201) {
            try {
                const body = JSON.parse(response.body);
                if (body.data && body.data.id) {
                    orderIds.push(body.data.id);
                }
            } catch (e) {
                console.error('Failed to parse create order response');
            }
        }
    }

    console.log(`Created ${orderIds.length} test orders`);
    return { orderIds, startTime: new Date().toISOString() };
}

export default function (data) {
    const headers = getHeaders();
    const orderIds = data.orderIds || [];

    // Randomly select which operation to perform
    const operation = Math.random();

    if (operation < 0.4 && orderIds.length > 0) {
        // 40% - Get order by ID
        group('Get Order by ID', function () {
            const orderId = orderIds[Math.floor(Math.random() * orderIds.length)];
            const url = `${config.baseUrl}/api/v1/orders/${orderId}`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_order_by_id' } });
            getOrderDuration.add(Date.now() - startTime);

            const success = check(response, {
                'GET order status is 200': (r) => r.status === 200,
                'GET order has data': (r) => {
                    try {
                        const body = JSON.parse(r.body);
                        return body.success === true && body.data;
                    } catch (e) {
                        return false;
                    }
                },
                'GET order response time < 300ms': (r) => r.timings.duration < 300,
            });

            if (success) {
                readSuccess.add(1);
            } else {
                readSuccess.add(0);
                readErrors.add(1);
            }
        });
    } else if (operation < 0.8) {
        // 40% - Get my orders (paginated)
        group('Get My Orders', function () {
            const page = Math.floor(Math.random() * 3); // Random page 0-2
            const size = [10, 20, 50][Math.floor(Math.random() * 3)]; // Random size
            const url = `${config.baseUrl}/api/v1/orders/my-orders?page=${page}&size=${size}`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_my_orders' } });
            getMyOrdersDuration.add(Date.now() - startTime);

            const success = check(response, {
                'GET my-orders status is 200': (r) => r.status === 200,
                'GET my-orders has content array': (r) => {
                    try {
                        const body = JSON.parse(r.body);
                        return body.success === true && body.data && Array.isArray(body.data.content);
                    } catch (e) {
                        return false;
                    }
                },
                'GET my-orders response time < 500ms': (r) => r.timings.duration < 500,
            });

            if (success) {
                readSuccess.add(1);
            } else {
                readSuccess.add(0);
                readErrors.add(1);
            }
        });
    } else {
        // 20% - Get my stats
        group('Get My Stats', function () {
            const url = `${config.baseUrl}/api/v1/orders/my-stats`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_my_stats' } });
            getStatsDuration.add(Date.now() - startTime);

            const success = check(response, {
                'GET stats status is 200': (r) => r.status === 200,
                'GET stats has completedOrders': (r) => {
                    try {
                        const body = JSON.parse(r.body);
                        return body.success === true && body.data && 'completedOrders' in body.data;
                    } catch (e) {
                        return false;
                    }
                },
                'GET stats response time < 200ms': (r) => r.timings.duration < 200,
            });

            if (success) {
                readSuccess.add(1);
            } else {
                readSuccess.add(0);
                readErrors.add(1);
            }
        });
    }

    // Think time
    sleep(Math.random() * 1 + 0.5); // 0.5-1.5 seconds (faster for reads)
}

export function teardown(data) {
    console.log(`Get Orders Load Test completed`);
    console.log(`Started at: ${data.startTime}`);
    console.log(`Ended at: ${new Date().toISOString()}`);
}

export function handleSummary(data) {
    return {
        'stdout': textSummary(data),
        'get-orders-summary.json': JSON.stringify(data, null, 2),
    };
}

function textSummary(data) {
    const metrics = data.metrics;
    let output = '\n=== GET ORDERS LOAD TEST SUMMARY ===\n\n';

    output += `Total Requests: ${metrics.http_reqs?.values?.count || 0}\n`;
    output += `Success Rate: ${((metrics.read_success?.values?.rate || 0) * 100).toFixed(2)}%\n`;
    output += `Errors: ${metrics.read_errors?.values?.count || 0}\n\n`;

    output += `Response Times by Operation:\n`;
    output += `  Get Order by ID:\n`;
    output += `    - p95: ${(metrics.get_order_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n`;
    output += `  Get My Orders:\n`;
    output += `    - p95: ${(metrics.get_my_orders_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n`;
    output += `  Get Stats:\n`;
    output += `    - p95: ${(metrics.get_stats_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n\n`;

    output += `Overall Throughput: ${(metrics.http_reqs?.values?.rate || 0).toFixed(2)} req/s\n`;

    return output;
}
