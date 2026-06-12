$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:GCLOUD_PROJECT = "demo-ecommerce"
$env:FIREBASE_ENABLED = "true"

Write-Host "Starting user-service with Firebase Emulator..."
Write-Host "FIREBASE_AUTH_EMULATOR_HOST = $env:FIREBASE_AUTH_EMULATOR_HOST"
Write-Host "GCLOUD_PROJECT = $env:GCLOUD_PROJECT"

Set-Location "f:\ecommerce-microservice"
& .\mvnw.cmd -f services/user-service/pom.xml spring-boot:run -Dmaven.test.skip=true "-Dspring-boot.run.profiles=local"
