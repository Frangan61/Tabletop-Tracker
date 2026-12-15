#!/usr/bin/env bash
# Build de l'APK debug TableTop Tracker sur Linux, SANS Android Studio :
#   1. télécharge un JDK 21 portable (Adoptium) dans $WORK
#   2. télécharge les cmdline-tools Android + installe platforms;android-35 / build-tools;35.0.0
#   3. npx cap add android && npx cap sync && ./gradlew assembleDebug
# Sortie : android/app/build/outputs/apk/debug/app-debug.apk
# Prérequis : node (npm), python3, tar, ~3 Go de libre. Variables : TTT_BUILD_DIR (défaut /tmp/ttt-apk-build)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${TTT_BUILD_DIR:-/tmp/ttt-apk-build}"
JDK="$WORK/jdk21"
SDK="$WORK/android-sdk"
mkdir -p "$WORK"

# --- 1) JDK 21 portable (téléchargement via node : curl/wget peuvent être bloqués) ---
if [ ! -x "$JDK/bin/java" ]; then
  echo "== JDK 21"
  node -e '
    (async () => {
      const url = "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse";
      const r = await fetch(url, { signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      require("fs").writeFileSync(process.argv[1], Buffer.from(await r.arrayBuffer()));
    })();' "$WORK/jdk21.tar.gz"
  mkdir -p "$JDK" && tar -xzf "$WORK/jdk21.tar.gz" -C "$JDK" --strip-components=1
fi
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"
java -version

# --- 2) Android SDK cmdline-tools ---
if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "== cmdline-tools"
  node -e '
    (async () => {
      const url = "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip";
      const r = await fetch(url, { signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      require("fs").writeFileSync(process.argv[1], Buffer.from(await r.arrayBuffer()));
    })();' "$WORK/cmdtools.zip"
  python3 - "$WORK/cmdtools.zip" "$SDK" <<'PY'
import zipfile, os, sys
z, sdk = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(sdk, "cmdline-tools"), exist_ok=True)
with zipfile.ZipFile(z) as f: f.extractall(os.path.join(sdk, "cmdline-tools"))
os.rename(os.path.join(sdk, "cmdline-tools", "cmdline-tools"), os.path.join(sdk, "cmdline-tools", "latest"))
PY
  chmod -R +x "$SDK/cmdline-tools/latest/bin"
fi
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null 2>&1 || true
"$SDK/cmdline-tools/latest/bin/sdkmanager" "platforms;android-35" "build-tools;35.0.0" "platform-tools" | tail -1

# --- 3) projet Capacitor + build ---
cd "$ROOT"
npm install --no-fund --no-audit
# clé de signature stable (hors git) : .secrets/signing.env si présent
[ -f "$ROOT/.secrets/signing.env" ] && set -a && . "$ROOT/.secrets/signing.env" && set +a
[ -d android ] || npx cap add android
./tools/patch-android-appupdate.sh   # plugin natif d'auto-mise-à-jour (in-app) + signature stable
npx cap sync
echo "sdk.dir=$SDK" > android/local.properties
cd android
./gradlew --stop >/dev/null 2>&1 || true
./gradlew assembleDebug --console=plain | tail -5
echo
echo "✅ APK : $ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
