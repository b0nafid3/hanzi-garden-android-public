#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
tools=${HANZI_BUILD_TOOLS:-"$sdk/build-tools/35.0.0"}
platform=${HANZI_ANDROID_JAR:-"$sdk/platforms/android-35/android.jar"}
java_home=${JAVA_HOME:?Set JAVA_HOME to a JDK 17 installation}
export JAVA_HOME="$java_home"
export PATH="$java_home/bin:$PATH"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/assets" "$tmp/classes" "$tmp/dex" build
cp -R app "$tmp/assets/app"
"$tools/aapt2" compile --dir android/res -o "$tmp/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A "$tmp/assets" -o "$tmp/unsigned.apk" "$tmp/resources.zip"
"$java_home/bin/javac" -source 8 -target 8 -Xlint:-options -classpath "$platform" -d "$tmp/classes" android/java/com/hanzigarden/app/MainActivity.java
"$java_home/bin/jar" cf "$tmp/classes.jar" -C "$tmp/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$tmp/dex" "$tmp/classes.jar"
"$java_home/bin/jar" ufM "$tmp/unsigned.apk" -C "$tmp/dex" classes.dex
"$tools/zipalign" -f 4 "$tmp/unsigned.apk" "$tmp/aligned.apk"
keystore=${HANZI_KEYSTORE:-"$HOME/.android/hanzi-garden-debug.keystore"}
if [[ ! -f "$keystore" ]]; then
  mkdir -p "$(dirname "$keystore")"
  "$java_home/bin/keytool" -genkeypair -keystore "$keystore" -storepass android -keypass android -alias hanzi-garden -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Hanzi Garden Debug" >/dev/null 2>&1
fi
"$tools/apksigner" sign --ks "$keystore" --ks-pass pass:android --key-pass pass:android --out build/hanzi-garden.apk "$tmp/aligned.apk"
"$tools/apksigner" verify build/hanzi-garden.apk
