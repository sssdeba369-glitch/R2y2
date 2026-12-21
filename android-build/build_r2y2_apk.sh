#!/bin/sh
set -eu

ROOT_DIR="$(pwd)"
ANDROID_SRC="$ROOT_DIR/android-build"
TOOLCHAIN="/tmp/android-toolchain"
JDK_HOME="$TOOLCHAIN/jdk"
PLATFORM="$TOOLCHAIN/platforms/android-34/android.jar"
BUILD_TOOLS="$TOOLCHAIN/build-tools/34.0.0"

export JAVA_HOME="$JDK_HOME"
export PATH="$JDK_HOME/bin:$BUILD_TOOLS:$PATH"

if [ ! -f "$PLATFORM" ] || [ ! -x "$BUILD_TOOLS/aapt2" ]; then
  echo "ERROR: Android SDK 34 toolchain missing at $TOOLCHAIN" >&2
  exit 1
fi

WORK="/tmp/r2y2-apk-work"
rm -rf "$WORK"
mkdir -p "$WORK/src/com/r2y2/workspace" "$WORK/res" "$WORK/assets/www" "$WORK/classes" "$WORK/bin"

cp "$ANDROID_SRC/AndroidManifest.xml" "$WORK/AndroidManifest.xml"
cp "$ANDROID_SRC/MainActivity.java" "$WORK/src/com/r2y2/workspace/MainActivity.java"

# Copy icons into mipmap-* folders
for d in mipmap-mdpi mipmap-hdpi mipmap-xhdpi mipmap-xxhdpi mipmap-xxxhdpi; do
  mkdir -p "$WORK/res/$d"
  cp "$ROOT_DIR/public/pwa-192x192.png" "$WORK/res/$d/ic_launcher.png"
done

# Copy compiled web app assets (excluding bulky uploaded screenshots & embedded APKs)
python3 - "$ROOT_DIR/dist" "$WORK/assets/www" <<'PYEOF'
import os, shutil, sys
src_dir, dst_dir = sys.argv[1], sys.argv[2]
for dirpath, dirnames, filenames in os.walk(src_dir):
    rel = os.path.relpath(dirpath, src_dir)
    if rel == "assets/aistudio" or rel.startswith("assets/aistudio/"):
        dirnames[:] = []
        continue
    target = dst_dir if rel == "." else os.path.join(dst_dir, rel)
    os.makedirs(target, exist_ok=True)
    for fn in filenames:
        if fn.lower().endswith(".apk") or fn.lower().endswith(".idsig"):
            continue
        shutil.copy2(os.path.join(dirpath, fn), os.path.join(target, fn))
print("Copied web assets to", dst_dir)
PYEOF

# 1. Compile resources
aapt2 compile --dir "$WORK/res" -o "$WORK/res.zip"
aapt2 link -I "$PLATFORM" \
    --manifest "$WORK/AndroidManifest.xml" \
    -A "$WORK/assets" \
    -o "$WORK/bin/app-unaligned.apk" \
    --java "$WORK/src" \
    "$WORK/res.zip"

# 2. Compile Java source (target 8)
javac -source 8 -target 8 \
    -cp "$PLATFORM" \
    -d "$WORK/classes" \
    "$WORK/src/com/r2y2/workspace/R.java" \
    "$WORK/src/com/r2y2/workspace/MainActivity.java"

# 3. Convert bytecode to classes.dex with d8
CLASS_FILES="$(find "$WORK/classes" -name '*.class')"
d8 --lib "$PLATFORM" --min-api 24 --output "$WORK/bin" $CLASS_FILES

# 4. Inject classes.dex into APK
python3 - "$WORK/bin/app-unaligned.apk" "$WORK/bin/classes.dex" <<'PYEOF'
import sys, zipfile
apk_path, dex_path = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(dex_path, "classes.dex")
print("Injected classes.dex")
PYEOF

# 5. Zipalign
zipalign -f 4 "$WORK/bin/app-unaligned.apk" "$WORK/bin/app-aligned.apk"

# 6. Debug keystore (create once in /tmp if missing)
KEYSTORE="$TOOLCHAIN/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -keystore "$KEYSTORE" \
    -storepass android -alias androiddebugkey -keypass android \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=R2Y2 Debug,O=R2Y2,C=US" >/dev/null 2>&1
fi

# 7. Sign with APK Signature Scheme v2 + v3
mkdir -p "$ROOT_DIR/.build-outputs" "$ROOT_DIR/public" "$ROOT_DIR/dist"
OUT_APK="$ROOT_DIR/.build-outputs/app-debug.apk"
apksigner sign \
    --ks "$KEYSTORE" \
    --ks-pass pass:android \
    --ks-key-alias androiddebugkey \
    --key-pass pass:android \
    --v1-signing-enabled false \
    --v2-signing-enabled true \
    --v3-signing-enabled true \
    --out "$OUT_APK" \
    "$WORK/bin/app-aligned.apk"

apksigner verify --verbose "$OUT_APK"
cp -f "$OUT_APK" "$ROOT_DIR/public/r2y2-app-debug.apk"
cp -f "$OUT_APK" "$ROOT_DIR/dist/r2y2-app-debug.apk"

echo "APK_BUILD_SUCCESS"
ls -lh "$OUT_APK" "$ROOT_DIR/public/r2y2-app-debug.apk" "$ROOT_DIR/dist/r2y2-app-debug.apk"
