@echo off
echo Starting user-service with Firebase Auth Emulator...
echo.
echo Configuration:
set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
set GCLOUD_PROJECT=demo-ecommerce
set FIREBASE_SERVICE_ACCOUNT_PATH=firebase-service-account-emulator.json
echo   FIREBASE_AUTH_EMULATOR_HOST=%FIREBASE_AUTH_EMULATOR_HOST%
echo   GCLOUD_PROJECT=%GCLOUD_PROJECT%
echo   FIREBASE_SERVICE_ACCOUNT_PATH=%FIREBASE_SERVICE_ACCOUNT_PATH%
echo.
cd /d "%~dp0"
call mvn spring-boot:run -DskipTests -Dmaven.test.skip=true -Dspring-boot.run.profiles=local ^
  "-Dspring-boot.run.jvmArguments=-DFIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 -DGCLOUD_PROJECT=demo-ecommerce" ^
  "-Dfirebase.service-account-path=firebase-service-account-emulator.json"
