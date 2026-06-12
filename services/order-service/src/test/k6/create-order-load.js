/**
 * K6 Load Test - Create Order API
 *
 * Tests the POST /api/v1/orders endpoint under various load conditions.
 *
 * Usage:
 *   # Smoke test (default)
 *   k6 run create-order-load.js
 *
 *   # Load test
 *   k6 run -e SCENARIO=load create-order-load.js
 *
 *   # Stress test
 *   k6 run -e SCENARIO=stress create-order-load.js
 *
 *   # With custom base URL
 *   k6 run -e BASE_URL=http://api.example.com -e AUTH_TOKEN=xxx create-order-load.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { config, thresholds, scenarios, getHeaders, generateCreateOrderRequest, tags } from './config.js';

// Custom metrics
const createOrderDuration = new Trend('create_order_duration', true);
const createOrderSuccess = new Rate('create_order_success');
const createOrderErrors = new Counter('create_order_errors');
const ordersCreated = new Counter('orders_created');

// Select scenario based on environment variable
const selectedScenario = __ENV.SCENARIO || 'smoke';

export const options = {
    scenarios: {
        [selectedScenario]: scenarios[selectedScenario],
    },
    thresholds: {
        ...thresholds,
        'create_order_duration': ['p(95)<1000'], // Create order should be < 1s for 95%
        'create_order_success': ['rate>0.95'],   // 95% success rate
    },
};

// Setup - runs once before all VUs
export function setup() {
    console.log(`Starting Create Order Load Test`);
    console.log(`Base URL: ${config.baseUrl}`);
    console.log(`Scenario: ${selectedScenario}`);

    // Verify API is reachable
    const healthCheck = http.get(`${config.baseUrl}/actuator/health`);
    if (healthCheck.status !== 200) {
        console.error('API health check failed!');
    }

    return { startTime: new Date().toISOString() };
}

// Main test function - runs for each VU iteration
export default function (data) {
    const url = `${config.baseUrl}/api/v1/orders`;
    const payload = JSON.stringify(generateCreateOrderRequest());
    const params = {
        headers: getHeaders(),
        tags: tags.createOrder,
    };

    // Create order
    const startTime = Date.now();
    const response = http.post(url, payload, params);
    const duration = Date.now() - startTime;

    // Record custom metrics
    createOrderDuration.add(duration);

    // Validate response
    const success = check(response, {
        'status is 201': (r) => r.status === 201,
        'response has success=true': (r) => {
            try {
                const body = JSON.parse(r.body);
                return body.success === true;
            } catch (e) {
                return false;
            }
        },
        'response has order ID': (r) => {
            try {
                const body = JSON.parse(r.body);
                return body.data && body.data.id;
            } catch (e) {
                return false;
            }
        },
        'response has order number': (r) => {
            try {
                const body = JSON.parse(r.body);
                return body.data && body.data.orderNumber && body.data.orderNumber.startsWith('ORD-');
            } catch (e) {
                return false;
            }
        },
        'response time < 1000ms': (r) => r.timings.duration < 1000,
    });

    if (success) {
        createOrderSuccess.add(1);
        ordersCreated.add(1);
    } else {
        createOrderSuccess.add(0);
        createOrderErrors.add(1);

        // Log error details for debugging
        if (response.status !== 201) {
            console.error(`Create order failed: ${response.status} - ${response.body}`);
        }
    }

    // Think time between requests (simulate real user behavior)
    sleep(Math.random() * 2 + 1); // 1-3 seconds
}

// Teardown - runs once after all VUs complete
export function teardown(data) {
    console.log(`Create Order Load Test completed`);
    console.log(`Started at: ${data.startTime}`);
    console.log(`Ended at: ${new Date().toISOString()}`);
}

// Handle summary
export function handleSummary(data) {
    return {
        'stdout': textSummary(data, { indent: ' ', enableColors: true }),
        'create-order-summary.json': JSON.stringify(data, null, 2),
    };
}

// Text summary helper
function textSummary(data, options) {
    const metrics = data.metrics;
    let output = '\n=== CREATE ORDER LOAD TEST SUMMARY ===\n\n';

    output += `Total Requests: ${metrics.http_reqs?.values?.count || 0}\n`;
    output += `Success Rate: ${((metrics.create_order_success?.values?.rate || 0) * 100).toFixed(2)}%\n`;
    output += `Orders Created: ${metrics.orders_created?.values?.count || 0}\n`;
    output += `Errors: ${metrics.create_order_errors?.values?.count || 0}\n\n`;

    output += `Response Times:\n`;
    output += `  - Avg: ${(metrics.http_req_duration?.values?.avg || 0).toFixed(2)}ms\n`;
    output += `  - p50: ${(metrics.http_req_duration?.values?.['p(50)'] || 0).toFixed(2)}ms\n`;
    output += `  - p95: ${(metrics.http_req_duration?.values?.['p(95)'] || 0).toFixed(2)}ms\n`;
    output += `  - p99: ${(metrics.http_req_duration?.values?.['p(99)'] || 0).toFixed(2)}ms\n`;
    output += `  - Max: ${(metrics.http_req_duration?.values?.max || 0).toFixed(2)}ms\n\n`;

    output += `Throughput: ${(metrics.http_reqs?.values?.rate || 0).toFixed(2)} req/s\n`;

    return output;
}
