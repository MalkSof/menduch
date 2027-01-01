#!/usr/bin/env bash
# Installs the app on the connected phone, opens it and leaves pictures of what it shows.
# Fails if it crashes or if the browser that draws it is not in front.
set -euo pipefail
mkdir -p screens
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
# Skips the questions that Chrome asks the first time.
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb logcat -c
adb shell am start -W -n com.menduch.app/com.google.androidbrowserhelper.trusted.LauncherActivity
for i in 1 2 3; do
  sleep 10
  adb exec-out screencap -p > "screens/$i.png"
done
adb logcat -d > screens/log.txt
adb shell dumpsys activity activities | grep -i 'topResumedActivity' | tee screens/front.txt
if grep -q 'FATAL EXCEPTION' screens/log.txt && grep -A2 'FATAL EXCEPTION' screens/log.txt | grep -q 'com.menduch.app'; then
  echo 'The app crashed'
  exit 1
fi
grep -q 'com.android.chrome' screens/front.txt
