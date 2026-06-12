# Order Service - K6 Load Tests

Performance and load tests for the Order Service API using [k6](https://k6.io/).

## Prerequisites

1. **Install k6**:
   ```bash
   # Windows (with Chocolatey)
   choco install k6

   # macOS
   brew install k6

   # Linux (Debian/Ubuntu)
   sudo gpg -k
   sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
   echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
   sudo apt-get update
   sudo apt-get install k6
   ```

2. **Running Order Service**:
   ```bash
   # Start all dependencies
   docker-compose up -d postgres kafka

   # Start order-service
   cd services/order-service
   mvn spring-boot:run
   ```

3. **Get JWT Token** (for authenticated endpoints):
   ```bash
   # From Keycloak - replace with your credentials
   export AUTH_TOKEN=$(curl -s -X POST \
     http://localhost:8180/realms/ecommerce/protocol/openid-connect/token \
     -d "client_id=order-service" \
     -d "username=testuser" \
     -d "password=testpassword" \
     -d "grant_type=password" | jq -r '.access_token')
   ```

## Test Scripts

| Script | Description |
|--------|-------------|
| `create-order-load.js` | Tests POST /api/v1/orders endpoint |
| `get-orders-load.js` | Tests GET endpoints (by ID, list, stats) |
| `mixed-workload.js` | Realistic mixed read/write traffic (70/20/10) |

## Running Tests

### Basic Usage

```bash
cd services/order-service/src/test/k6

# Smoke test (default - 1 VU, 30 seconds)
k6 run create-order-load.js

# With authentication
k6 run -e AUTH_TOKEN=$AUTH_TOKEN create-order-load.js

# Custom base URL
k6 run -e BASE_URL=http://api.example.com create-order-load.js
```

### Test Scenarios

Each script supports multiple scenarios via the `SCENARIO` environment variable:

```bash
# Smoke test (1 VU, 30s) - Basic sanity check
k6 run -e SCENARIO=smoke create-order-load.js

# Load test (50 VUs, 5 min) - Normal production load
k6 run -e SCENARIO=load create-order-load.js

# Stress test (up to 200 VUs) - Find breaking point
k6 run -e SCENARIO=stress create-order-load.js

# Spike test - Sudden traffic spike
k6 run -e SCENARIO=spike create-order-load.js

# Soak test (50 VUs, 30 min) - Extended duration
k6 run -e SCENARIO=soak create-order-load.js
```

### Mixed Workload Test

The most realistic test - simulates actual e-commerce traffic:

```bash
# Run mixed workload
k6 run -e SCENARIO=load -e AUTH_TOKEN=$AUTH_TOKEN mixed-workload.js
```

Traffic distribution:
- 70% Read operations (browse, check status)
- 20% Create orders
- 10% Cancel orders

## Performance Thresholds (SLOs)

| Metric | Threshold |
|--------|-----------|
| Response time p50 | < 200ms |
| Response time p95 | < 500ms |
| Response time p99 | < 1000ms |
| Error rate | < 1% |
| Throughput | > 50 req/s |

Operation-specific thresholds:
- Create order: p95 < 1500ms
- Read by ID: p95 < 300ms
- List orders: p95 < 500ms
- Cancel order: p95 < 1000ms

## Output & Reports

### Console Output

Tests output real-time metrics to the console and a summary at the end.

### JSON Reports

Each test generates a JSON summary file:
- `create-order-summary.json`
- `get-orders-summary.json`
- `mixed-workload-summary.json`

### Grafana Cloud k6 (Optional)

Stream results to Grafana Cloud for visualization:

```bash
k6 run --out cloud create-order-load.js
```

### InfluxDB + Grafana (Self-hosted)

```bash
# Start InfluxDB
docker run -d --name influxdb -p 8086:8086 influxdb:1.8

# Run with InfluxDB output
k6 run --out influxdb=http://localhost:8086/k6 create-order-load.js
```

## CI/CD Integration

### GitHub Actions Example

```yaml
load-test:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4

    - name: Start services
      run: docker-compose up -d

    - name: Install k6
      run: |
        sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
        echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
        sudo apt-get update
        sudo apt-get install k6

    - name: Run load test
      run: |
        cd services/order-service/src/test/k6
        k6 run -e SCENARIO=smoke mixed-workload.js

    - name: Upload results
      uses: actions/upload-artifact@v4
      with:
        name: k6-results
        path: services/order-service/src/test/k6/*-summary.json
```

## Troubleshooting

### Common Issues

1. **Connection refused**
   ```
   Error: dial tcp 127.0.0.1:8083: connect: connection refused
   ```
   - Ensure order-service is running
   - Check BASE_URL is correct

2. **401 Unauthorized**
   - Ensure AUTH_TOKEN is set and valid
   - Token may have expired - regenerate it

3. **High error rate**
   - Check service logs for errors
   - May indicate service is overloaded
   - Try reducing VU count

### Debug Mode

Run with verbose output:
```bash
k6 run --verbose create-order-load.js
```

## Interpreting Results

### Good Results
- Error rate < 1%
- p95 response time within thresholds
- Consistent throughput

### Warning Signs
- Error rate > 1% but < 5%
- p95 approaching thresholds
- Throughput fluctuating

### Action Required
- Error rate > 5%
- p95 exceeding thresholds
- Throughput declining under load

## Next Steps

After running load tests:

1. **Analyze bottlenecks** - Check service metrics, database queries
2. **Profile application** - Use async-profiler, JFR
3. **Tune configuration** - Connection pools, thread pools
4. **Scale horizontally** - Add more instances
5. **Cache optimization** - Add/improve caching
