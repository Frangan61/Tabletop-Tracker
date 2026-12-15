"use strict";
// Wrapper Android (Capacitor) : config valide + webDir complet et autonome (pas de serveur requis).
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

// capacitor.config.json : webDir = static (les pages y sont à la racine avec chemins relatifs)
const cfg = JSON.parse(fs.readFileSync(path.join(root, "capacitor.config.json"), "utf8"));
assert.ok(cfg.appId && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(cfg.appId), "appId reverse-domain valide : " + cfg.appId);
assert.ok(cfg.appName, "appName renseigné");
assert.strictEqual(cfg.webDir, "static", "webDir = static");
assert.ok(fs.existsSync(path.join(root, cfg.webDir, "index.html")), "webDir/index.html existe");

// les 9 pages + assets clés existent dans webDir (l'APK embarque tout, hors serveur)
const pages = ["index.html", "players.html", "player.html", "games.html", "game.html", "finder.html", "history.html", "new-match.html", "settings.html", "tournament.html"];
for (const p of pages) assert.ok(fs.existsSync(path.join(root, "static", p)), "page présente : " + p);
for (const a of ["manifest.webmanifest", "sw.js", "styles.css", "js/app.js", "js/changelog.js", "js/scoring.js", "js/store.js", "js/share.js", "js/seed-games.js", "icons/icon-192.png"]) {
  assert.ok(fs.existsSync(path.join(root, "static", a)), "asset présent : " + a);
}
// changelog.js chargé par TOUTES les pages (pop-up nouveautés + patch notes)
for (const p of pages) {
  assert.ok(fs.readFileSync(path.join(root, "static", p), "utf8").includes("js/changelog.js"), p + " charge changelog.js");
}
// données de patch notes valides : versions semver-ish, items non vides, triées du plus récent au plus ancien
const changelog = require(path.join(root, "static", "js", "changelog.js"));
assert.ok(Array.isArray(changelog) && changelog.length >= 5, "changelog : au moins 5 versions");
for (const e of changelog) {
  assert.ok(/^\d+\.\d+\.\d+$/.test(e.version), "version semver : " + e.version);
  assert.ok(Array.isArray(e.items) && e.items.length && e.items.every((i) => typeof i === "string" && i.length > 3), "items non vides pour v" + e.version);
}
for (let i = 1; i < changelog.length; i++) {
  assert.ok(changelog[i - 1].version.localeCompare(changelog[i].version, undefined, { numeric: true }) > 0, "tri décroissant des versions");
}
// les pages référencent leurs assets en relatif (pas de /api/ pour les assets) -> OK dans une WebView
for (const p of pages) {
  const html = fs.readFileSync(path.join(root, "static", p), "utf8");
  assert.ok(!/src="\//.test(html) && !/href="\//.test(html), p + " : chemins relatifs (pas de racine absolue)");
  // viewport-fit=cover : indispensable pour que env(safe-area-inset-*) soit non nul en edge-to-edge (Android 15)
  assert.ok(html.includes("viewport-fit=cover"), p + " : viewport-fit=cover (safe areas)");
}
// safe-area insets dans le CSS : boutons jamais cachés sous la barre de navigation système (APK)
const css = fs.readFileSync(path.join(root, "static", "styles.css"), "utf8");
assert.ok(css.includes("env(safe-area-inset-bottom)"), "styles.css : safe-area bottom (barre de nav)");
assert.ok(css.includes("env(safe-area-inset-top)"), "styles.css : safe-area top (barre de statut)");

// package.json déclare Capacitor
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert.ok(pkg.devDependencies["@capacitor/core"], "@capacitor/core déclaré");
assert.ok(pkg.devDependencies["@capacitor/android"], "@capacitor/android déclaré");
assert.ok(pkg.devDependencies["@capacitor/cli"], "@capacitor/cli déclaré");
assert.ok(pkg.devDependencies["@capacitor/browser"], "@capacitor/browser déclaré (liens externes dans l'APK)");

// .gitignore exclut les artefacts de build
assert.ok(fs.existsSync(path.join(root, ".gitignore")), ".gitignore présent");

// mise à jour in-app de l'APK : version embarquée + manifeste version.json + bannière de téléchargement
const appjs = fs.readFileSync(path.join(root, "static", "js", "app.js"), "utf8");
assert.ok(/APP_VERSION = "[0-9]+\.[0-9]+\.[0-9]+"/.test(appjs), "APP_VERSION embarquée");
assert.ok(appjs.includes("UPDATE_JSON_URL"), "UPDATE_JSON_URL (version.json sur la branche apk/)");
assert.ok(appjs.includes("checkUpdate"), "checkUpdate présent");
assert.ok(appjs.includes("@capacitor/browser") || appjs.includes("Plugins.Browser"), "téléchargement via @capacitor/browser");

// tableaux : conteneur scrollable horizontal (.table-wrap) pour éviter le débordement sur petit écran
const css2 = fs.readFileSync(path.join(root, "static", "styles.css"), "utf8");
assert.ok(css2.includes(".table-wrap") && css2.includes("overflow-x: auto"), "styles.css : .table-wrap scrollable");
assert.ok(appjs.includes("wrapTables") && appjs.includes("MutationObserver"), "app.js : wrapTables (y compris tableaux re-rendus)");

// plugin natif d'auto-mise-à-jour (téléchargement in-app + installateur système, sans passer par Chrome)
for (const f of ["android-plugin/app-update/build.gradle", "android-plugin/app-update/src/main/AndroidManifest.xml",
  "android-plugin/app-update/src/main/java/com/frangan61/tabletoptracker/appupdate/AppUpdatePlugin.java",
  "android-plugin/app-update/src/main/res/xml/file_paths.xml", "tools/patch-android-appupdate.sh"]) {
  assert.ok(fs.existsSync(path.join(root, f)), "fichier présent : " + f);
}
const pluginJava = fs.readFileSync(path.join(root, "android-plugin/app-update/src/main/java/com/frangan61/tabletoptracker/appupdate/AppUpdatePlugin.java"), "utf8");
assert.ok(pluginJava.includes("REQUEST_INSTALL_PACKAGES") || fs.readFileSync(path.join(root, "android-plugin/app-update/src/main/AndroidManifest.xml"), "utf8").includes("REQUEST_INSTALL_PACKAGES"), "permission REQUEST_INSTALL_PACKAGES");
assert.ok(pluginJava.includes("FileProvider") && pluginJava.includes("ACTION_VIEW"), "FileProvider + ACTION_VIEW (installateur système)");
assert.ok(appjs.includes("AppUpdate") && appjs.includes("downloadAndInstall"), "app.js : bouton qui tente l'install in-app (repli navigateur)");

// signature stable (mises à jour in-app sans « package conflicts ») : clé hors git, .gitignore couvre .secrets/
const patch = fs.readFileSync(path.join(root, "tools", "patch-android-appupdate.sh"), "utf8");
assert.ok(patch.includes("tttStable") && patch.includes("TTT_KEYSTORE"), "patch script : signingConfig stable (clé fixe)");
assert.ok(patch.includes(".secrets/ttt-signing.keystore"), "clé par défaut hors dépôt (.secrets/)");
const gi = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
assert.ok(gi.includes(".secrets/") && gi.includes("*.keystore"), ".gitignore : .secrets/ et *.keystore exclus");

// calendrier : ne déborde pas du cadre (minmax(0,1fr) + panneau borné) ; picker joueurs (recherche au lieu de liste)
assert.ok(css2.includes("repeat(7, minmax(0, 1fr))"), "cal-grid : minmax(0,1fr) anti-débordement");
assert.ok(css2.includes("grid-auto-rows"), "cal-grid : lignes de hauteur fixe (pas d'espace entre semaines)");
assert.ok(css2.includes(".cal-panel"), "panneau calendrier borné (.cal-panel)");
assert.ok(css2.includes(".picker-input"), "player picker : champ de recherche");
assert.ok(/\.picker\s*{[^}]*position:\s*relative/.test(css2), "picker position:relative (liste déroulante ancrée sous le champ)");
assert.ok(appjs.includes("playerPicker"), "app.js : playerPicker (recherche joueurs)");

console.log("capacitor.test.js : OK (config valide, webDir=static autonome, 9 pages, package.json, .gitignore)");
