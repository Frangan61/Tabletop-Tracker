# 🎲 TableTop Tracker

Application web **locale** pour consigner vos parties de jeux de société :
joueurs, jeux, scores bruts et classement, avec **pondération par la complexité
BGG (poids 1–5)** du jeu joué.

- 100 % local : les données restent sur votre machine (`localStorage` du navigateur)
- Zéro dépendance lourde : Python 3 (stdlib uniquement) + navigateur + (optionnel) Git
- Recherche de jeux via l'API BoardGameGeek (optionnelle, avec repli en saisie manuelle)

## 🚀 Lancement rapide

Ouvrir un terminal dans le dossier du projet, puis selon votre système :

| Système | Commandes |
|---|---|
| **Windows (PowerShell)** | `py server.py` |
| **Windows (CMD)** | `python server.py` |
| **macOS / Linux** | `python3 server.py` |
| **Android (Termux)** | `python3 server.py` |

Puis ouvrir **http://127.0.0.1:8787** dans le navigateur.

⚠️ Sous Windows, la commande Python s'appelle `py` ou `python` (**pas `python3`**),
et on sépare les commandes par `;` ou des sauts de ligne (**pas `&&`**).

```powershell
# Windows PowerShell — exemple complet
cd C:\Users\Paul\Tabletop-Tracker
py server.py
```

```bash
# macOS / Linux / Termux
cd Tabletop-Tracker
python3 server.py
```

**Sans serveur** (zéro install, recherche BGG désactivée) : ouvrir directement
`static/index.html` dans le navigateur (double-clic sur Windows).

Le serveur n'écoute que sur `127.0.0.1` (votre machine uniquement). Voir plus bas pour
les variables d'environnement `PORT`, `HOST`, `BGG_API_KEY` selon l'OS.

## 📋 Commandes selon l'OS (référence)

| Action | Windows PowerShell | Windows CMD | macOS/Linux/Termux |
|---|---|---|---|
| Lancer le serveur | `py server.py` | `python server.py` | `python3 server.py` |
| Vérifier Python | `py --version` | `python --version` | `python3 --version` |
| Port perso | `$env:PORT="9000"; py server.py` | `set PORT=9000` puis `python server.py` | `PORT=9000 python3 server.py` |
| Servir sur le Wi-Fi | `$env:HOST="0.0.0.0"; py server.py` | `set HOST=0.0.0.0` puis `python server.py` | `HOST=0.0.0.0 python3 server.py` |
| Clé BGG | `$env:BGG_API_KEY="votre_cle"; py server.py` | `set BGG_API_KEY=votre_cle` puis `python server.py` | `BGG_API_KEY=votre_cle python3 server.py` |
| Arrêter le serveur | fermer la fenêtre (ou `Ctrl+C`) | `Ctrl+C` | `Ctrl+C` ou `pkill -f server.py` |
| Plusieurs commandes | `a; b; c` | `a & b & c` | `a && b && c` |
| Voir l'IP du PC (pour le Wi-Fi) | `ipconfig` | `ipconfig` | `ip addr` ou `hostname -I` |
| Lancer les tests | `node tests/scoring.test.js` (idem partout) | idem | idem |
| Bump cache PWA | `py tools/bump_cache.py` | `python tools/bump_cache.py` | `python3 tools/bump_cache.py` |

## 📲 Installer l'app sur un nouvel appareil (step by step)

Le dépôt est public : chacun peut avoir **sa propre copie** de l'app (ses propres données).

### Sur un ordinateur (Windows / macOS / Linux)

1. **Installer Python 3** : https://www.python.org/downloads/ — sur Windows, **cocher
   « Add Python to PATH »**. Vérifier : `py --version` (Windows) ou `python3 --version`.
2. **Installer Git** : https://git-scm.com/downloads — choisir « Git from the command line… ».
3. Terminal :
   ```powershell
   # Windows PowerShell
   cd C:\Users\Paul
   git clone https://github.com/Frangan61/Tabletop-Tracker.git
   cd Tabletop-Tracker
   py server.py
   ```
   ```bash
   # macOS / Linux
   git clone https://github.com/Frangan61/Tabletop-Tracker.git
   cd Tabletop-Tracker
   python3 server.py
   ```
4. Ouvrir **http://127.0.0.1:8787** → l'app est prête.
5. **Installer comme une app de bureau** (optionnel) : menu ⋮ du navigateur →
   « Installer TableTop Tracker ».
6. **Mises à jour** : `git checkout main; git pull` (Windows) / `git checkout main && git pull`,
   puis relancer le serveur.

### Sur un smartphone Android (Termux)

```bash
pkg update && pkg install -y python git
git clone https://github.com/Frangan61/Tabletop-Tracker.git
cd Tabletop-Tracker
python3 server.py
```
Puis Chrome sur le téléphone : `http://127.0.0.1:8787`, menu ⋮ →
**« Ajouter à l'écran d'accueil »** (icône 🎲, fonctionne hors-ligne).
Laisser Termux tourner en arrière-plan (ne pas le swiper ; optionnel : `pkg install termux-api`
puis `termux-wake-lock`, et `termux-boot` pour lancer au démarrage du téléphone).

Mises à jour : `git checkout main && git pull` puis `pkill -f server.py; python3 server.py`,
puis **recharger la page 2 fois** dans Chrome.

### Sur iPhone

Pas de serveur local simple sur iOS : lancer le PC sur le même Wi-Fi avec
`$env:HOST="0.0.0.0"; py server.py` (Windows) ou `HOST=0.0.0.0 python3 server.py`,
puis sur l'iPhone Safari → `http://<IP-du-PC>:8787` (IP du PC : `ipconfig` / `ip addr`),
Partager → « Sur l'écran d'accueil ».

### 📤 Partager une seule partie avec un ami (code)

Bouton **🔗 Partager** sur chaque partie (accueil, fiche jeu, historique joueur) →
génère un **code texte** (`TTT1:…`, ~500 caractères, copiable par SMS/WhatsApp/mail) :

1. Paul enregistre la partie, clique **🔗 Partager**, copie le code, l'envoie à Henri
2. Henri : ⚙ Paramètres → **« Importer une partie partagée »** → colle le code → **Importer**
3. La partie s'ajoute chez Henri : **jeu et joueurs créés automatiquement** s'il ne les a pas
   (reconnus par id BGG / nom, même « Katan » = « Catan »), leurs **infos erronées sont
   rectifiées** (poids, tags, durée, image, Best, favori…), les **points sont recalculés avec
   son historique**, et un **anti-doublon** bloque les réimports.

### Transférer toute une base (sauvegarde)

⚙ Paramètres → **Exporter en JSON** → envoyer le fichier → ⚙ Paramètres → **Importer un JSON**
sur l'autre appareil. ⚠️ Les données (`localStorage`) sont propres à chaque navigateur/appareil :
en Wi-Fi partagé (`HOST=0.0.0.0`), chacun écrit dans son propre navigateur — une seule personne
enregistre les parties, puis partage le JSON export. ⚠️ `HOST=0.0.0.0` = aucune authentification,
à n'utiliser que sur un Wi-Fi de confiance.

## 📱 APK Android autonome (Capacitor) — ouvrir l'app sans rien lancer

L'app web est embarquée telle quelle dans une vraie app Android grâce à **Capacitor** (`webDir = static`) :
**plus besoin de serveur, de Termux ni de PowerShell sur le téléphone** — on ouvre l'icône, c'est tout.
Les données restent sur l'appareil (`localStorage`), et le partage de parties entre appareils se fait
par **codes `TTT1:`** (🔗 Partager → copier le code → ⚙ Paramètres → importer chez l'autre).

### Build de l'APK (une seule fois, sur un PC Windows)
Prérequis : **Node.js LTS**, **Android Studio** (avec SDK Android) + **JDK 21** (Capacitor 7 compile
en « source release 21 » : Temurin 21, ex. `winget install EclipseAdoptium.Temurin.21.JDK`,
puis `setx JAVA_HOME "C:\Program Files\Eclipse Adoptium\jdk-21..."` — AGP accepte 17+, mais le code
Capacitor exige 21).
```powershell
cd C:\Users\Paul\Tabletop-Tracker
git checkout main
git pull
npm install                 # installe @capacitor/* (devDependencies)
npx cap add android         # génère le projet android/ (une fois)
npx cap sync                # copie static/ dans le projet Android
npx cap open android        # ouvre Android Studio
# Dans Android Studio : menu Build > Build Bundle(s) / APK(s) > Build APK(s)
# ou en ligne de commande :
cd android
.\gradlew.bat assembleDebug
# APK généré : android\app\build\outputs\apk\debug\app-debug.apk
```
> 💡 **APK déjà prêt** : une version debug buildée (Capacitor 7.6, JDK 21, compileSdk 35) est disponible
> sur la branche `apk/v0.1.0` :
> `https://raw.githubusercontent.com/Frangan61/Tabletop-Tracker/apk/v0.1.0/apk/tabletop-tracker-debug.apk`
> Sur Linux, `tools/build-apk-linux.sh` refait le build complet sans Android Studio.

### 🔄 Mise à jour de l'APK directement dans l'app
Au lancement, l'APK compare sa version à `apk/version.json` (branche `apk/v0.1.0`). Si une version plus
récente existe, une bannière « ⬇️ Mise à jour vX disponible » s'affiche en haut avec un bouton
**« ⬇️ Installer la mise à jour »** :
- le **plugin natif local** (`android-plugin/app-update`, injecté par `tools/patch-android-appupdate.sh`)
  télécharge l'APK **dans l'app** puis ouvre directement l'**installateur Android** — plus besoin de Chrome ;
- ✅ **tes données sont conservées** (même app, localStorage identique) ;
- à faire **une seule fois** : autoriser « Installer des applications inconnues » pour **TableTop Tracker**
  (Paramètres → Applications → Accès spécial → Installer des apps inconnues → TableTop Tracker → Autoriser) ;
- si le téléchargement in-app est refusé, l'app rebascule automatiquement sur Chrome (`@capacitor/browser`) ;
- chaque nouveau build publié sur `apk/v0.1.0` met à jour `version.json` + l'APK : la bannière réapparaît.

> Build PC : après `npx cap add android`, lance `./tools/patch-android-appupdate.sh` (une fois) pour
> enregistrer le plugin, puis `npx cap sync` et build comme d'habitude.

### 🔏 Signature stable — pour que les mises à jour in-app s'installent par-dessus
Android n'autorise une mise à jour d'APK que si **la signature est identique** à celle de l'app installée
(sinon : « App not installed as package conflicts with an existing package »).
- `tools/patch-android-appupdate.sh` injecte un `signingConfig` « stable » : clé lue dans `$TTT_KEYSTORE`
  (et `$TTT_STORE_PWD`/`$TTT_KEY_PWD`/`$TTT_KEY_ALIAS`), sinon `.secrets/ttt-signing.keystore` (dans le repo
  mais **ignoré par git** — ne jamais commiter), sinon la debug keystore `~/.android/debug.keystore`.
- Créer sa propre clé une fois : `keytool -genkeypair -keystore .secrets/ttt-signing.keystore -storetype PKCS12
  -alias ttt -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=TableTop Tracker"` puis `chmod 600 .secrets/*`.
- **Migration unique** (si une ancienne APK signée autrement est installée) : ⚙ Paramètres → **Exporter en JSON**
  → désinstaller l'ancienne app → installer la nouvelle → ⚙ → **Importer le JSON**. Ensuite, plus besoin
  de réinstaller : la bannière ⬇️ met à jour directement.

### Installer l'APK sur un téléphone
- Copier `app-debug.apk` sur le téléphone (message, Drive, câble USB…), puis ouvrir le fichier
  → autoriser « Installer depuis cette source » (sources inconnues) → Installer.
- Ou via USB avec ADB : `adb install android\app\build\outputs\apk\debug\app-debug.apk`
- **Pas besoin du Play Store** (distribution « sideload » gratuite). Pour publier sur le Play : compte
  développeur (25 $ unique) + build release signé.

### Mettre à jour l'app après un `git pull`
```powershell
cd C:\Users\Paul\Tabletop-Tracker
git checkout main
git pull
npx cap sync
cd android
.\gradlew.bat assembleDebug
# réinstaller l'APK sur le téléphone (les données localStorage sont conservées)
```

### Notes APK
- La recherche **BGG** passe par le proxy local `/api/bgg/...` : dans l'APK (sans serveur), elle
  affiche « API indisponible » → **saisie manuelle** du jeu (le formulaire existe). En Wi-Fi avec le
  serveur lancé (`HOST=0.0.0.0 py server.py` sur un autre appareil), la recherche BGG refonctionne
  si l'app pointe dessus — sinon, saisie manuelle.
- Les liens externes (ex. « Voir sur BGG ↗ ») s'ouvrent dans le navigateur du téléphone
  (plugin `@capacitor/browser`).

## 🔑 Clé API BoardGameGeek (optionnel)

L'API XML2 de BGG exige une clé d'application (gratuite, profil BGG → *Developer*). Lancez avec :
- Windows PowerShell : `$env:BGG_API_KEY="votre_cle"; py server.py`
- macOS/Linux/Termux : `BGG_API_KEY=votre_cle python3 server.py`

Sans clé, la page **Jeux** retombe en saisie manuelle (nom + poids 1–5).

## 📊 Formule de points dynamique (⚙ Paramètres)

```
points du joueur = (points_de_rang(rang) + perf) × poids_BGG(jeu)   (si multiplicateur activé)
```

- Points de rang par défaut : 1er = 10, 2e = 7, 3e = 5, 4e = 3, 5e = 2, 6e+ = 1
- **perf dynamique** — 3 modes au choix dans ⚙ Paramètres :
  - **match-z (défaut, recommandé)** : z-score du score **dans la partie en cours**
    (`perf = coef × clamp(z,0,3) / diviseur`, diviseur = 6 par défaut → **petit bonus**, max `coef/2`)
    → marche dès la 1ʳᵉ partie et est insensible à l'échelle absolue du score (jeux « course à N points ») ;
    ex-aequo général = 0 pour tous
  - **percentile** : `perf = coef × % des scores historiques du jeu battus` (0 sans historique)
  - **zscore** : `coef × clamp(z,0,3)/3` vs l'historique du jeu
  - ex-aequo = même rang ; jeux 🏌️ « plus petit score gagne » : inversion gérée dans tous les modes
- Exemple (match-z) : partie à 3 joueurs, scores 100/96/90, victoire poids 1 → z≈1,14 → perf≈1,9 → (10+1,9)×1 ≈ 11,9 pts

Les points sont stockés avec la partie ; bouton « Recalculer toutes les parties » dans ⚙ Paramètres
(la migration vers `match-z` est automatique et **rétroactive** sur les anciennes parties).

## 🎮 Fonctionnalités

- **50 jeux populaires pré-chargés** à la 1ʳᵉ ouverture (id BGG, poids, 👍 Best, durée, mode,
  tags) + bouton « ✨ Ajouter les 50 jeux populaires manquants » (sans doublon)
- **Autocomplétion** (filtrage « contient », insensible casse/accents) pour choisir le jeu dans
  « Nouvelle partie » et les tags dans « Trouver un jeu »
- **Fiche jeu éditable** : tags ajoutables/supprimables, ⭐ favori, 👍 meilleur à N joueurs (BGG Best)
- **Recherche de jeu** 🎯 : filtres nombre de joueurs, 👍 Best, durée max, tags, nom, ⭐ favoris
- **Classement** : 4 catégories (⚔️ Compétitif / 🏓 Duel 1v1 / 🤝 Coopératif / 👥 Duo / 📊 Tout),
  3 formules (complète rang+perf × poids / podium seul rang × poids / **rang seul** sans poids ni perf),
  filtres de période, **comparaison de
  joueurs cochés sur les parties communes uniquement** + **⚔️ face-à-face** à 2 joueurs
- **Page perso par joueur** : historique, records, stats 5/10 dernières parties, courbes d'évolution
- **Nouvelle partie** : autocomplétion du jeu, aperçu des rangs/points en direct, mode coop
  (🏆/💀) pour les jeux coopératifs
- **🗓️ Historique** : calendrier où les jours « s'allument » selon les filtres choisis (joueurs et/ou jeux,
  recherchés par préfixe) ; clic sur un jour = parties de ce jour
- **🏆 Tournoi** : poules aléatoires ou **têtes de série façon FIFA** (les forts séparés jusqu'en finale)
- **Top 10 des scores par jeu** (ou scores d'équipe en coop)
- **Partage de parties par code** `TTT1:…` entre appareils
- **PWA** installable (hors-ligne), ⚙ export/import JSON + CSV, reset des parties protégé par
  mot de passe (hash SHA-256 côté client)

## 🗂 Structure

```
Tabletop-Tracker/
├── server.py               # serveur local (loopback) : statiques + proxy API BGG
├── capacitor.config.json   # wrapper APK Android (webDir = static) — app autonome sans serveur
├── package.json            # dépendances Capacitor (@capacitor/core/android/cli/browser)
├── tools/bump_cache.py     # bump de version du cache PWA (?v=N) à chaque déploiement
├── static/
│   ├── *.html              # 9 pages
│   ├── styles.css
│   ├── manifest.webmanifest / sw.js / icons/
│   └── js/                 # scoring, store, stats, charts, bgg, share, tournament,
│                           # seed-games, app + page-*.js (une page par fichier)
└── tests/                  # 12 suites de tests Node (aucun framework requis)
```

## 🧪 Tests

```bash
node tests/app.test.js          # h(), autocomplétion/filtrage
node tests/scoring.test.js      # rangs, pondération BGG, perf dynamique
node tests/store.test.js        # CRUD, persistance, recalcul, export/import
node tests/features.test.js     # mdp hashé, reset, comparaison, podium, face-à-face
node tests/capacitor.test.js     # wrapper APK : config valide, webDir autonome
node tests/coop.test.js         # coop/duo, catégories, parties communes
node tests/share.test.js        # codes TTT1: encode/decode/import, anti-doublon, rectif jeu
node tests/seed.test.js         # 50 jeux de base
node tests/tournament.test.js   # tirage de poules (aléatoire + têtes de série)
node tests/finder.test.js       # page recherche : liste rendue
node tests/smoke-pages.test.js  # les 9 pages s'exécutent (DOM mocké strict)
node tests/pwa.test.js          # manifest, service worker, cache-busting ?v=N
```
(les chemins avec `/` fonctionnent aussi sous Windows avec Node.)

## 💾 Données

`localStorage` du navigateur, clé `ttt:v1`. Sauvegarde/transfert : ⚙ Paramètres → Exporter JSON.
