# Configuration Firebase (une seule fois, ~10 minutes)

Ce guide active la **synchro de groupe** de TableTop Tracker : des amis partagent un
code de groupe et retrouvent automatiquement les parties des autres. Le service
(Firebase, plan Spark) est **100 % gratuit, sans carte bancaire**, et ne se met pas
en pause meme avec tres peu d'utilisation.

## 1. Creer le projet

1. Va sur https://console.firebase.google.com et connecte-toi avec un compte Google.
2. Clique sur **Ajouter un projet** (ou "Create project").
3. Nomme-le par ex. `tabletop-tracker`, desactive Google Analytics si propose, valide.

## 2. Activer Firestore

1. Dans le menu de gauche : **Build** (Construire) > **Firestore Database**.
2. Clique **Create database** (Creer une base).
3. Choisis **Production mode**, une region (ex. europe-west), puis **Enable**.

## 3. Coller les regles de securite

Toujours dans Firestore Database, onglet **Rules** (Regles). Remplace tout le contenu par :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /groups/{groupId}/{document=**} {
      allow get, list, create, update, delete: if true;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Clique sur **Publish** (Publier). Ces regles rendent chaque groupe accessible
seulement a qui connait son code (l'emplacement des donnees est derive du code par
SHA-256), et interdisent toute enumeration des groupes existants.

## 4. Recuperer la configuration

1. Ouvre **Parametres du projet** (roue dentee en haut a gauche) > onglet **General**.
2. Descends jusqu'a **Vos applications / Your apps** : clique sur l'icone **</>** (Web).
3. Nomme l'app "tabletop-tracker-web" (pas d'hebergement), **Register app**.
4. Un bloc `firebaseConfig` s'affiche : recopie les valeurs de **projectId** et de **apiKey**.
   (La "Web API Key" figure aussi dans Parametres du projet > General > Cles API.)

## 5. Activer dans l'application

Edite le fichier `static/js/firebase-config.js` du depot et remplis :

```js
window.TTT_FIREBASE = {
  projectId: "ton-project-id",
  apiKey: "ta-cle-api"
};
```

Committe (ou envoie-moi les deux valeurs et je le fais). C'est termine :
- dans l'appli, **Parametres > Groupe** : cree un groupe, un code s'affiche (ex. K7M2-P9XQ) ;
- chaque ami installe l'appli, ouvre Parametres > Groupe et tape ce code. C'est tout.
- a chaque ouverture de l'appli et a chaque partie ajoutee, tout se synchronise tout seul.

## Notes

- Sans cette configuration, l'appli continue de fonctionner 100 % en local comme avant.
- Les donnees d'un groupe ne sont visibles que par qui possede le code ; quitter un
groupe n'efface rien localement. Creer son propre groupe pour son propre cercle est
ouvert a tous.
- Limites du plan gratuit : largement suffisantes (500 Mo, ~50 000 lectures/jour) pour
  des groupes de joueurs de societe.
