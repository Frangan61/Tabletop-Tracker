# 🎲 TableTop Tracker

Application web pour consigner vos parties de jeux de société :
joueurs, jeux, scores bruts et classement, avec **pondération par la complexité
BGG (poids 1–5)** du jeu joué.

- **Version en ligne** (rien à installer) : https://frangan61.github.io/Tabletop-Tracker/ —
  déploiement automatique à chaque mise à jour du dépôt ; installable comme app (PWA).
- 100 % local : vos données restent sur votre machine (`localStorage` du navigateur),
  sauf si vous activez la synchro de groupe (optionnelle)
- Zéro dépendance lourde : Python 3 (stdlib uniquement) + navigateur + (optionnel) Git
- Recherche de jeux via l'API BoardGameGeek (optionnelle, avec repli en saisie manuelle)

## ☁️ Synchronisation de groupe (optionnelle, multi-groupes)

Partagez un **code de groupe** entre amis : les parties enregistrées par chacun
apparaissent chez tous (mode direct, sans validation). L'envoi est automatique à
chaque partie ; la réception se fait **uniquement** en appuyant sur « Synchroniser
maintenant » dans ⚙ Paramètres → Groupe (pas de lecture en ligne à l'ouverture,
pour économiser le quota gratuit Firebase). Quand une synchro reçoit des parties,
un **badge rouge** s'affiche sur « ⚙ Paramètres » et un **bandeau t'accueille sur la
page Classement** — sans aucune lecture cloud supplémentaire.

- Sans le code, personne ne peut voir les données d'un groupe ; chacun peut créer
  son propre groupe pour son propre cercle d'amis.
- **Multi-groupes** : un groupe par cercle (famille, copains du jeudi, collègues…),
  données isolées par groupe, changement de groupe actif dans ⚙ Paramètres.
  Les parties et stats affichées sont celles du groupe actif, rien ne se mélange.
- Configuration Firebase **une seule fois** (gratuit, sans carte bancaire) :
  voir [FIREBASE_SETUP.md](FIREBASE_SETUP.md) et le résumé pas à pas plus bas.
- Pour que la recherche BGG fonctionne dans l'appli en ligne, mettez en place une
  fois le mini-relais gratuit décrit dans [WORKER_SETUP.md](WORKER_SETUP.md).
  Tant qu'il n'est pas fait, l'appli reste 100 % locale comme avant.

## 🛠 Tutoriels express (services en ligne)

Les guides pas à pas avec captures attendues sont dans
[FIREBASE_SETUP.md](FIREBASE_SETUP.md) (synchro) et
[WORKER_SETUP.md](WORKER_SETUP.md) (recherche BGG). Résumé :

### 1. Activer la synchro de groupe (Firebase, ~10 min, une seule fois)

1. Créez un projet sur https://console.firebase.google.com (plan Spark gratuit,
   aucune carte bancaire).
2. Dans le projet : **Build → Firestore Database → Créer une base de données**
   → région **europe-west** → mode **production** → règles de sécurité : lecture/écriture
   publiques sur la collection `groups` (le code du groupe fait office de mot de passe,
   voir FIREBASE_SETUP.md pour les règles exactes).
3. **Authentication → Sign-in method → activez « Anonyme »**.
4. Paramètres du projet (⚙) → **Vos applications → Web** → copiez la config
   (`apiKey`, `projectId`, etc.).
5. Sur GitHub : éditez `static/js/firebase-config.js` et collez-y la config.
   ⚠️ La clé API Firebase est **publique par conception** (ce n'est pas un secret) ;
   la sécurité vient des règles Firestore + du code du groupe.
6. Attendez ~5 min (déploiement GitHub Pages), rechargez la page 2× : le panneau
   « ☁️ Groupe » apparaît dans ⚙ Paramètres. Créez un groupe, partagez le code.

### 2. Activer la recherche BGG en ligne (Cloudflare Worker, ~10 min, une seule fois)

1. Créez un compte gratuit sur https://dash.cloudflare.com → **Workers & Pages →
   Create Worker**.
2. Copiez le code de `cloudflare-worker/bgg-proxy.js` du dépôt dans l'éditeur du
   Worker → **Deploy**.
3. Dans **Settings → Variables** du Worker : créez un **secret** `BGG_TOKEN` avec
   votre clé d'application BGG (profil BGG → *Developer*). ⚠️ Le token ne doit
   **jamais** être mis dans le dépôt GitHub, uniquement dans le secret Cloudflare.
4. Copiez l'URL du Worker (`https://…​.workers.dev`) et mettez-la dans
   `static/js/firebase-config.js` via `window.TTT_BGG_PROXY_URL = "https://…"`.
5. Attendez ~5 min, rechargez 2× : la recherche BGG fonctionne dans l'appli en ligne.

> 💡 Après chaque mise à jour du site, recharger la page **2 fois** (ou Ctrl+Maj+R)
> pour que le service worker prenne la nouvelle version.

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
Le plus simple : utiliser directement la **version en ligne**
https://frangan61.github.io/Tabletop-Tracker/ et l'ajouter à l'écran d'accueil.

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

## 🔑 Clé API BoardGameGeek (optionnel)

L'API XML2 de BGG exige une clé d'application (gratuite, profil BGG → *Developer*).
- En **local** : lancez avec la variable `BGG_API_KEY` (voir tableau ci-dessus).
- En **ligne** : la clé est dans le secret `BGG_TOKEN` du Worker Cloudflare
  (voir le tutoriel express plus haut) — jamais dans le dépôt.

Sans clé, la page **Jeux** retombe en saisie manuelle (nom + poids 1–5).

## 📊 Formule de points dynamique (⚙ Paramètres)

```
points du joueur = (points_de_rang(rang) + perf) × poids_BGG(jeu)   (si multiplicateur activé)
```

- Points de rang par défaut : 1er = 10, 2e = 7, 3e = 5, 4e = 3, 5e = 2, 6e+ = 1
- **perf dynamique** : compare le score brut à **tous les scores des parties précédentes du même
  jeu** — mode **percentile** (défaut : `perf = coef × % de scores historiques battus`) ou
  **zscore** (`coef × clamp(z,0,3)/3`) ; `perf = 0` sans historique ; ex-aequo = même rang
- Exemple : victoire (10) avec un score à 90 % de l'historique, poids 2.3 → (10+9)×2.3 ≈ 43,7 pts

Les points sont stockés avec la partie ; bouton « Recalculer toutes les parties » dans ⚙ Paramètres.

## 🎮 Fonctionnalités

- **50 jeux populaires pré-chargés** à la 1ʳᵉ ouverture (id BGG, poids, 👍 Best, durée, mode,
  tags) + bouton « ✨ Ajouter les 50 jeux populaires manquants » (sans doublon)
- **Recherche BGG intégrée** (en ligne) : ajoutez un jeu depuis BoardGameGeek avec sa fiche
  complète (poids, durée, image, Best, tags), cases **« Nom exact uniquement »** et
  **« Extensions uniquement »**, résultats commençant par la recherche affichés en premier
- **Extensions BGG en 1 clic** : sur la page d'un jeu, panneau « Extensions BGG » pour
  ajouter ses extensions avec fiche pré-remplie
- **📚 Import en lot (v1.5.0)** : photographiez votre ludothèque, faites lire la liste des
  jeux par une IA, collez-la dans Jeux → « ➕ Ajouter un jeu » → « Import en lot » : chaque
  jeu est retrouvé sur BoardGameGeek, cochez, validez, tout est ajouté d'un clic
- **Autocomplétion** (filtrage « contient », insensible casse/accents) pour choisir le jeu dans
  « Nouvelle partie » et les tags dans « Trouver un jeu »
- **Fiche jeu éditable** : tags ajoutables/supprimables, ⭐ favori, 👍 meilleur à N joueurs (BGG Best)
- **Recherche de jeu** 🎯 : filtres nombre de joueurs, 👍 Best, durée max, tags, nom, ⭐ favoris
- **Classement** : 4 catégories (⚔️ Compétitif / 🏓 Duel 1v1 / 🤝 Coopératif / 👥 Duo / 📊 Tout),
  2 formules (complète rang+perf × poids / podium seul), filtres de période, **comparaison de
  joueurs cochés sur les parties communes uniquement, avec bascule 📊 Points / ♟️ ELO** +
  **⚔️ face-à-face** à 2 joueurs
- **Classement ELO** : évolution type échecs à chaque partie compétitive (suit le filtre de
  période, coop et duo exclues), panneau sur la page d'accueil, **colonne ELO + graphe en
  barres sur la page Joueurs** et **carte ELO + courbe d'évolution sur chaque page joueur**
  (graphe à bascule 📊 Points cumulés / ♟️ ELO)
- **Duels et némésis** : sur la page d'un joueur, bilan face-à-face contre chaque adversaire,
  « némésis » (celui qui te bat le plus) et « victime préférée »
- **🎲 On joue à quoi ce soir ?** : indiquez le nombre de joueurs, le temps
  disponible et la complexité max (poids BGG) → 3 suggestions parmi vos jeux
  (celui qu'on n'a pas sorti depuis longtemps remonte), et **jeu du mois** le plus joué
- **Page perso par joueur** : historique, records, stats 5/10 dernières parties, courbes d'évolution
- **Nouvelle partie** : autocomplétion du jeu, aperçu des rangs/points en direct, mode coop
  (🏆/💀) pour les jeux coopératifs
- **🏆 Tournoi** : poules aléatoires ou **têtes de série façon FIFA** (les forts séparés jusqu'en finale)
- **Top 10 des scores par jeu** (ou scores d'équipe en coop)
- **Partage de parties par code** `TTT1:…` entre appareils
- **☁️ Synchro multi-groupes** avec code d'invitation, badge de nouvelles parties reçues
- **📝 Patch Notes** : historique complet des mises à jour dans ⚙ Paramètres
- **🎉 Pop-up « Quoi de neuf ? » (v1.5.4)** : après chaque mise à jour, un pop-up
  s'affiche une fois et résume les nouveautés depuis votre version précédente
- **📚 Import en lot (v1.5.0, corrigé v1.5.5)** : collez une liste de jeux (ex : lue
  sur une photo de ludothèque par une IA) ; l'appli les retrouve sur BGG un par un
  (pause entre requêtes pour respecter la limite de débit, repli sur la recherche
  large si le nom exact échoue), vous cochez, vous validez ; syntaxe
  **« Jeu | Auteur »** (v1.5.6, élargie v1.5.8 aux tirets « Jeu — Auteur ») pour lever
  les ambiguïtés de noms (ex : « Settlement — Bruno Cathala ») ; **miniatures BGG** (v1.5.7) dans les résultats de recherche et
  le tableau d'import pour vérifier d'un coup d'œil que c'est le bon jeu
- **PWA** installable (hors-ligne), ⚙ export/import JSON + CSV, reset des parties protégé par
  mot de passe (hash SHA-256 côté client)
- **🧹 Pages allégées (v1.4.0)** : sections secondaires repliées d'un clic (ELO, face-à-face,
  dernières parties, historiques, ajout de jeu, réglages…), historiques limités à 10 parties avec bouton
  « Tout voir », extensions BGG chargées seulement quand on ouvre la section

## 🗂 Structure

```
Tabletop-Tracker/
├── server.py               # serveur local (loopback) : statiques + proxy API BGG
├── FIREBASE_SETUP.md       # guide pas à pas : synchro de groupe (Firestore)
├── WORKER_SETUP.md         # guide pas à pas : relais BGG (Cloudflare Worker)
├── cloudflare-worker/      # code du Worker BGG (le token reste en secret, pas ici)
├── tools/bump_cache.py     # bump de version du cache PWA (?v=N) à chaque déploiement
├── static/
│   ├── *.html              # 9 pages
│   ├── styles.css
│   ├── manifest.webmanifest / sw.js / icons/
│   └── js/                 # scoring, store, stats, charts, bgg, share, sync, tournament,
│                           # seed-games, firebase-config, app + page-*.js (une page par fichier)
└── tests/                  # suites de tests Node (aucun framework requis)
```

## 🧪 Tests

```bash
node tests/app.test.js          # h(), autocomplétion/filtrage
node tests/scoring.test.js      # rangs, pondération BGG, perf dynamique
node tests/store.test.js        # CRUD, persistance, recalcul, export/import
node tests/features.test.js     # mdp hashé, reset, comparaison, podium, face-à-face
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

`localStorage` du navigateur. Sans groupe : clé `ttt:v1`. Avec la synchro :
registre des groupes dans `TTT:groups:v1` et une clé par groupe `ttt:v1:g:<code>`
(les données de chaque groupe sont isolées). Sauvegarde/transfert :
⚙ Paramètres → Exporter JSON.
