/**
 * K6 Load Test Configuration for Order Service
 *
 * Environment Variables:
 * - BASE_URL: API base URL (default: http://localhost:8083)
 * - AUTH_TOKEN: JWT token for authentication
 *
 * Usage:
 *   k6 run -e BASE_URL=http://localhost:8083 -e AUTH_TOKEN=<token> script.js
 */

// Base configuration
export const config = {
    baseUrl: __ENV.BASE_URL || 'http://localhost:8083',
    authToken: __ENV.AUTH_TOKEN || '',
};

// Thresholds - Performance SLOs
export const thresholds = {
    // Response time thresholds
    http_req_duration: [
        'p(50)<200',   // 50% of requests should be below 200ms
        'p(95)<500',   // 95% of requests should be below 500ms
        'p(99)<1000',  // 99% of requests should be below 1000ms
    ],
    // Error rate threshold
    http_req_failed: ['rate<0.01'], // Error rate should be below 1%
    // Throughput (requests per second)
    http_reqs: ['rate>50'], // At least 50 requests per second
};

// Scenario configurations
export const scenarios = {
    // Smoke test - basic sanity check
    smoke: {
        executor: 'constant-vus',
        vus: 1,
        duration: '30s',
    },

    // Load test - normal load
    load: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '1m', target: 50 },   // Ramp up to 50 users
            { duration: '3m', target: 50 },   // Stay at 50 users
            { duration: '1m', target: 0 },    // Ramp down
        ],
    },

    // Stress test - find breaking point
    stress: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '2m', target: 50 },   // Ramp up
            { duration: '2m', target: 100 },  // Increase load
            { duration: '2m', target: 150 },  // Push harder
            { duration: '2m', target: 200 },  // Peak load
            { duration: '2m', target: 0 },    // Ramp down
        ],
    },

    // Spike test - sudden traffic spike
    spike: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '30s', target: 10 },  // Warm up
            { duration: '10s', target: 200 }, // Spike!
            { duration: '1m', target: 200 },  // Stay at spike
            { duration: '10s', target: 10 },  // Scale down
            { duration: '30s', target: 0 },   // Recovery
        ],
    },

    // Soak test - extended duration
    soak: {
        executor: 'constant-vus',
        vus: 50,
        duration: '30m',
    },
};

// HTTP headers with authentication
export function getHeaders() {
    const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    };

    if (config.authToken) {
        headers['Authorization'] = `Bearer ${config.authToken}`;
    }

    return headers;
}

// Generate random UUID (k6 compatible)
export function randomUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Generate random order request
export function generateCreateOrderRequest() {
    const itemCount = Math.floor(Math.random() * 3) + 1; // 1-3 items
    const items = [];

    for (let i = 0; i < itemCount; i++) {
        items.push({
            productId: randomUUID(),
            quantity: Math.floor(Math.random() * 5) + 1, // 1-5 quantity
            productName: `Test Product ${i + 1}`,
            productSku: `SKU-LOAD-${Date.now()}-${i}`,
            unitPrice: Math.floor(Math.random() * 500000) + 50000, // 50,000 - 550,000 VND
        });
    }

    return {
        items: items,
        shippingAddress: {
            fullName: `Load Test User ${Date.now()}`,
            phone: '0123456789',
            addressLine1: '123 Load Test Street',
            city: 'Ho Chi Minh',
            country: 'Vietnam',
        },
        paymentMethod: ['CREDIT_CARD', 'BANK_TRANSFER', 'COD'][Math.floor(Math.random() * 3)],
        notes: `Load test order at ${new Date().toISOString()}`,
    };
}

// Custom metrics tags
export const tags = {
    createOrder: { name: 'create_order' },
    getOrderById: { name: 'get_order_by_id' },
    getMyOrders: { name: 'get_my_orders' },
    cancelOrder: { name: 'cancel_order' },
    getStats: { name: 'get_stats' },
};
