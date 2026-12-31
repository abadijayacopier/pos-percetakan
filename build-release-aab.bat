@echo off
setlocal
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "GRADLE_USER_HOME=D:\.gradle"
set "TEMP=D:\tmp_gradle"
set "TMP=D:\tmp_gradle"
set "PATH=%JAVA_HOME%\bin;%PATH%"

if not exist "D:\tmp_gradle" mkdir "D:\tmp_gradle"

echo [1/3] Building React client and syncing Capacitor Android...
cd /d "%~dp0client"
call npm run cap:sync
if errorlevel 1 exit /b 1

echo [2/3] Compiling Signed Release AAB and Release APK...
cd /d "%~dp0client\android"
call gradlew.bat bundleRelease assembleRelease --no-daemon
if errorlevel 1 exit /b 1

echo [3/3] Copying outputs to dist-android...
if not exist "%~dp0dist-android" mkdir "%~dp0dist-android"
copy /Y "%~dp0client\android\app\build\outputs\bundle\release\app-release.aab" "%~dp0dist-android\POS-Abadi-Jaya-v1.2.0-release.aab"
copy /Y "%~dp0client\android\app\build\outputs\apk\release\app-release.apk" "%~dp0dist-android\POS-Abadi-Jaya-v1.2.0-release.apk"

echo.
echo SELESAI! Output Release tersedia di:
echo - %~dp0dist-android\POS-Abadi-Jaya-v1.2.0-release.aab (Google Play)
echo - %~dp0dist-android\POS-Abadi-Jaya-v1.2.0-release.apk (Install langsung)
pause
