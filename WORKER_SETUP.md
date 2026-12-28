# Relais BGG via Cloudflare Worker (~15 min, une seule fois)

Ce petit service gratuit permet a la recherche BGG de fonctionner directement dans
l'appli en ligne (frangan61.github.io), pour toi et tes amis, sans rien installer.
Le token BGG reste secret, stocke chez Cloudflare.

## 1. Creer le Worker

1. Va sur https://dash.cloudflare.com et cree un compte gratuit (aucune carte bancaire).
2. Menu de gauche : **Workers & Pages** > **Create** > **Worker**.
3. Donne un nom, par ex. `bgg-ttt-x7k2` (mets quelques chiffres/lettres au hasard,
   l'URL servira de discret emplacement), puis **Deploy**.
4. Clique sur **Edit code** (Modifier le code), supprime le contenu et colle tout le
   contenu du fichier `cloudflare-worker/bgg-proxy.js` de ce depot. Clique **Deploy**.

## 2. Ajouter le token BGG en secret

1. Dans la page du Worker : **Settings** (Parametres) > **Variables and Secrets**.
2. **Add** : nom `BGG_TOKEN`, valeur = ton token BGG, type **Secret**. **Save** / **Deploy**.

## 3. Brancher l'appli

Copie l'URL du Worker (affichee en haut de sa page), de la forme
`https://bgg-ttt-x7k2.ton-compte.workers.dev`, et mets-la dans
`static/js/firebase-config.js` :

```js
window.TTT_BGG_PROXY_URL = "https://...";
```

Committe (ou envoie l'URL et je le fais). C'est termine : la recherche BGG fonctionne
alors dans l'appli pour tout le monde.

## Notes

- Plan gratuit : 100 000 requetes/jour, largement au-dela des besoins.
- Sans cette configuration, l'appli retombe sur le serveur local (`python3 server.py`
  avec la variable BGG_API_KEY) comme avant.
- Le token ne doit jamais etre ecrit dans le depot GitHub (public).
