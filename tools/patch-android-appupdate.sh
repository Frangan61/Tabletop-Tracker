#!/usr/bin/env bash
# Injecte le plugin local d'auto-mise-à-jour (android-plugin/app-update) dans le projet android/
# généré par `npx cap add android`. À lancer UNE FOIS après chaque `npx cap add android` :
#   ./tools/patch-android-appupdate.sh
# (idempotent : ne touche rien si déjà patché)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID="$ROOT/android"
[ -d "$ANDROID" ] || { echo "android/ absent : lance d'abord 'npx cap add android'" >&2; exit 1; }

# 1) settings.gradle : déclare le module du plugin
if ! grep -q "app-update-plugin" "$ANDROID/settings.gradle"; then
  cat >> "$ANDROID/settings.gradle" <<'EOF'

// plugin local : auto-mise à jour de l'APK (téléchargement in-app + installateur système)
include ':app-update-plugin'
project(':app-update-plugin').projectDir = new File(rootDir, '../android-plugin/app-update')
EOF
fi

# 2) app/build.gradle : dépendance sur le plugin
if ! grep -q "app-update-plugin" "$ANDROID/app/build.gradle"; then
  sed -i "s|implementation project(':capacitor-android')|implementation project(':capacitor-android')\n    implementation project(':app-update-plugin')|" "$ANDROID/app/build.gradle"
fi

# 3) MainActivity : enregistre le plugin (on part du fichier MainActivity.java existant)
MAIN=$(find "$ANDROID/app/src/main/java" -name MainActivity.java | head -1)
[ -n "$MAIN" ] || { echo "MainActivity.java introuvable" >&2; exit 1; }
FULL_PKG=$(sed -n 's/^package \(.*\);/\1/p' "$MAIN" | head -1)
cat > "$MAIN" <<EOF
package $FULL_PKG;

import android.os.Bundle;
import com.frangan61.tabletoptracker.appupdate.AppUpdatePlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(AppUpdatePlugin.class);
    super.onCreate(savedInstanceState);
  }
}
EOF

echo "✅ patch app-update appliqué (settings.gradle + app/build.gradle + MainActivity)"
