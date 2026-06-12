/**
 * K6 Load Test - Mixed Workload
 *
 * Simulates realistic e-commerce traffic patterns:
 * - 70% Read operations (browse orders, check status)
 * - 20% Create order operations
 * - 10% Cancel order operations
 *
 * This represents typical production traffic where users browse
 * much more than they create orders.
 *
 * Usage:
 *   k6 run mixed-workload.js
 *   k6 run -e SCENARIO=load mixed-workload.js
 *   k6 run -e SCENARIO=stress mixed-workload.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';
import { config, thresholds, scenarios, getHeaders, generateCreateOrderRequest, randomUUID } from './config.js';

// Custom metrics
const createOrderDuration = new Trend('create_order_duration', true);
const readOrderDuration = new Trend('read_order_duration', true);
const cancelOrderDuration = new Trend('cancel_order_duration', true);

const operationSuccess = new Rate('operation_success');
const createSuccess = new Rate('create_success');
const readSuccess = new Rate('read_success');
const cancelSuccess = new Rate('cancel_success');

const totalOrders = new Counter('total_orders_created');
const cancelledOrders = new Counter('cancelled_orders');
const errorCount = new Counter('error_count');

const activeOrders = new Gauge('active_orders');

// Shared state for order IDs (using SharedArray for multi-VU access)
import { SharedArray } from 'k6/data';

const selectedScenario = __ENV.SCENARIO || 'smoke';

export const options = {
    scenarios: {
        [selectedScenario]: scenarios[selectedScenario],
    },
    thresholds: {
        ...thresholds,
        'operation_success': ['rate>0.95'],
        'create_order_duration': ['p(95)<1500'],
        'read_order_duration': ['p(95)<500'],
        'cancel_order_duration': ['p(95)<1000'],
    },
};

// Local storage for created orders (per VU)
let vuOrderIds = [];

export function setup() {
    console.log('\n=== MIXED WORKLOAD LOAD TEST ===\n');
    console.log(`Base URL: ${config.baseUrl}`);
    console.log(`Scenario: ${selectedScenario}`);
    console.log('Traffic Distribution: 70% Read, 20% Create, 10% Cancel\n');

    // Verify API health
    const healthCheck = http.get(`${config.baseUrl}/actuator/health`);
    if (healthCheck.status !== 200) {
        console.warn('Warning: API health check returned non-200 status');
    }

    // Create initial orders for read operations
    const initialOrders = [];
    const headers = getHeaders();

    console.log('Creating initial test orders...');
    for (let i = 0; i < 20; i++) {
        const payload = JSON.stringify(generateCreateOrderRequest());
        const response = http.post(`${config.baseUrl}/api/v1/orders`, payload, { headers });

        if (response.status === 201) {
            try {
                const body = JSON.parse(response.body);
                if (body.data && body.data.id) {
                    initialOrders.push({
                        id: body.data.id,
                        orderNumber: body.data.orderNumber,
                        status: body.data.status,
                    });
                }
            } catch (e) {
                // Ignore parse errors
            }
        }
    }

    console.log(`Created ${initialOrders.length} initial orders\n`);

    return {
        initialOrders,
        startTime: new Date().toISOString(),
    };
}

export default function (data) {
    const headers = getHeaders();
    const initialOrders = data.initialOrders || [];

    // Combine initial orders with VU-created orders
    const allOrderIds = [...initialOrders.map(o => o.id), ...vuOrderIds];

    // Random operation selection based on traffic distribution
    const operation = Math.random();

    if (operation < 0.70) {
        // 70% - Read operations
        performReadOperation(headers, allOrderIds);
    } else if (operation < 0.90) {
        // 20% - Create order
        performCreateOrder(headers);
    } else {
        // 10% - Cancel order
        performCancelOrder(headers, allOrderIds);
    }

    // Variable think time based on operation
    sleep(Math.random() * 2 + 0.5); // 0.5-2.5 seconds
}

function performReadOperation(headers, orderIds) {
    const readType = Math.random();

    if (readType < 0.5 && orderIds.length > 0) {
        // 50% of reads - Get order by ID
        group('Read: Get Order by ID', function () {
            const orderId = orderIds[Math.floor(Math.random() * orderIds.length)];
            const url = `${config.baseUrl}/api/v1/orders/${orderId}`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_order_by_id' } });
            readOrderDuration.add(Date.now() - startTime);

            const success = check(response, {
                'Read by ID: status 200': (r) => r.status === 200,
                'Read by ID: has data': (r) => {
                    try {
                        return JSON.parse(r.body).success === true;
                    } catch (e) {
                        return false;
                    }
                },
            });

            recordResult(success, 'read');
        });
    } else if (readType < 0.85) {
        // 35% of reads - Get my orders list
        group('Read: Get My Orders', function () {
            const page = Math.floor(Math.random() * 5);
            const url = `${config.baseUrl}/api/v1/orders/my-orders?page=${page}&size=10`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_my_orders' } });
            readOrderDuration.add(Date.now() - startTime);

            const success = check(response, {
                'Read list: status 200': (r) => r.status === 200,
                'Read list: is paginated': (r) => {
                    try {
                        const body = JSON.parse(r.body);
                        return body.data && 'content' in body.data;
                    } catch (e) {
                        return false;
                    }
                },
            });

            recordResult(success, 'read');
        });
    } else {
        // 15% of reads - Get stats
        group('Read: Get Stats', function () {
            const url = `${config.baseUrl}/api/v1/orders/my-stats`;

            const startTime = Date.now();
            const response = http.get(url, { headers, tags: { name: 'get_stats' } });
            readOrderDuration.add(Date.now() - startTime);

            const success = check(response, {
                'Read stats: status 200': (r) => r.status === 200,
            });

            recordResult(success, 'read');
        });
    }
}

function performCreateOrder(headers) {
    group('Write: Create Order', function () {
        const payload = JSON.stringify(generateCreateOrderRequest());
        const url = `${config.baseUrl}/api/v1/orders`;

        const startTime = Date.now();
        const response = http.post(url, payload, { headers, tags: { name: 'create_order' } });
        createOrderDuration.add(Date.now() - startTime);

        const success = check(response, {
            'Create: status 201': (r) => r.status === 201,
            'Create: has order ID': (r) => {
                try {
                    const body = JSON.parse(r.body);
                    if (body.success && body.data && body.data.id) {
                        // Store order ID for future operations
                        vuOrderIds.push(body.data.id);
                        // Keep only last 100 orders per VU to avoid memory issues
                        if (vuOrderIds.length > 100) {
                            vuOrderIds.shift();
                        }
                        return true;
                    }
                    return false;
                } catch (e) {
                    return false;
                }
            },
        });

        if (success) {
            totalOrders.add(1);
            activeOrders.add(1);
        }

        recordResult(success, 'create');
    });
}

function performCancelOrder(headers, orderIds) {
    group('Write: Cancel Order', function () {
        // Only try to cancel if we have orders
        if (orderIds.length === 0) {
            // No orders to cancel, perform a read instead
            performReadOperation(headers, orderIds);
            return;
        }

        // Select a random order to cancel (preferably from VU's own orders)
        let orderId;
        if (vuOrderIds.length > 0 && Math.random() < 0.8) {
            // 80% chance to cancel own order
            const index = Math.floor(Math.random() * vuOrderIds.length);
            orderId = vuOrderIds[index];
            // Remove from local list
            vuOrderIds.splice(index, 1);
        } else {
            orderId = orderIds[Math.floor(Math.random() * orderIds.length)];
        }

        const url = `${config.baseUrl}/api/v1/orders/${orderId}/cancel`;
        const reason = 'Load test cancellation';

        const startTime = Date.now();
        const response = http.post(`${url}?reason=${encodeURIComponent(reason)}`, null, {
            headers,
            tags: { name: 'cancel_order' },
        });
        cancelOrderDuration.add(Date.now() - startTime);

        // Cancel might fail if order is already cancelled or in uncancellable state
        // This is expected behavior, so we accept 200 or 400
        const success = check(response, {
            'Cancel: status 200 or 400': (r) => r.status === 200 || r.status === 400,
        });

        if (response.status === 200) {
            cancelledOrders.add(1);
            activeOrders.add(-1);
            cancelSuccess.add(1);
        } else {
            cancelSuccess.add(0);
        }

        recordResult(success, 'cancel');
    });
}

function recordResult(success, type) {
    operationSuccess.add(success ? 1 : 0);

    switch (type) {
        case 'read':
            readSuccess.add(success ? 1 : 0);
            break;
        case 'create':
            createSuccess.add(success ? 1 : 0);
            break;
        case 'cancel':
            // Already recorded in performCancelOrder
            break;
    }

    if (!success) {
        errorCount.add(1);
    }
}

export function teardown(data) {
    console.log('\n=== MIXED WORKLOAD TEST COMPLETED ===\n');
    console.log(`Started at: ${data.startTime}`);
    console.log(`Ended at: ${new Date().toISOString()}`);
}

export function handleSummary(data) {
    return {
        'stdout': generateSummary(data),
        'mixed-workload-summary.json': JSON.stringify(data, null, 2),
    };
}

function generateSummary(data) {
    const m = data.metrics;
    let output = '\n' + '='.repeat(60) + '\n';
    output += '           MIXED WORKLOAD TEST RESULTS\n';
    output += '='.repeat(60) + '\n\n';

    // Overall metrics
    output += '--- OVERALL METRICS ---\n';
    output += `Total Requests:     ${m.http_reqs?.values?.count || 0}\n`;
    output += `Success Rate:       ${((m.operation_success?.values?.rate || 0) * 100).toFixed(2)}%\n`;
    output += `Total Errors:       ${m.error_count?.values?.count || 0}\n`;
    output += `Throughput:         ${(m.http_reqs?.values?.rate || 0).toFixed(2)} req/s\n\n`;

    // Response times
    output += '--- RESPONSE TIMES (p95) ---\n';
    output += `Create Order:       ${(m.create_order_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n`;
    output += `Read Operations:    ${(m.read_order_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n`;
    output += `Cancel Order:       ${(m.cancel_order_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n\n`;

    // Operation counts
    output += '--- OPERATION COUNTS ---\n';
    output += `Orders Created:     ${m.total_orders_created?.values?.count || 0}\n`;
    output += `Orders Cancelled:   ${m.cancelled_orders?.values?.count || 0}\n\n`;

    // Success rates by operation
    output += '--- SUCCESS RATES ---\n';
    output += `Create:             ${((m.create_success?.values?.rate || 0) * 100).toFixed(2)}%\n`;
    output += `Read:               ${((m.read_success?.values?.rate || 0) * 100).toFixed(2)}%\n`;
    output += `Cancel:             ${((m.cancel_success?.values?.rate || 0) * 100).toFixed(2)}%\n\n`;

    output += '='.repeat(60) + '\n';

    return output;
}
