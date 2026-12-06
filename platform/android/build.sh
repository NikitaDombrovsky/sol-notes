#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
mkdir -p "$work/res/drawable-nodpi" "$work/assets" "$work/classes" "$work/dex"
cp release/mobile/icon-192.png "$work/res/drawable-nodpi/icon.png"
cp release/mobile/index.html "$work/assets/"
"$tools/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$tools/aapt2" link -I "$jar" --manifest platform/android/AndroidManifest.xml -A "$work/assets" -o "$work/base.apk" "$work/res.zip"
javac --release 8 -classpath "$jar" -d "$work/classes" platform/android/MainActivity.java
jar cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --min-api 26 --lib "$jar" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out release/SOL-Android.apk "$work/aligned.apk"
"$tools/apksigner" verify release/SOL-Android.apk
