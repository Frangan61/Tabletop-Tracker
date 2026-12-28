/* TableTop Tracker - configuration de la synchronisation de groupe (Firebase).
   A remplir UNE SEULE FOIS lors de la mise en place du service (voir
   FIREBASE_SETUP.md a la racine du depot). Tant que projectId/apiKey sont vides,
   la synchronisation de groupe reste desactivee et l'appli est 100 % locale.
   NB : cette cle API "Web" est publique par conception (elle n'est pas secrete) ;
   la protection des donnees vient des regles Firestore + du code de groupe. */
window.TTT_FIREBASE = {
  projectId: "tabletoptracker-279f9",
  apiKey: "AIzaSyDR8tnfxW-oCeULTZBlyqRhBhmssDqOfg"
};

/* Relais BGG (v1.2.2, optionnel) : URL de ton Cloudflare Worker qui transmet les
   requetes a BoardGameGeek avec ton token BGG garde secret (voir WORKER_SETUP.md).
   Exemple : "https://bgg-ttt-x7k2.ton-compte.workers.dev". Tant que c'est vide,
   la recherche BGG retombe sur le serveur local (server.py). */
window.TTT_BGG_PROXY_URL = "https://bgg-ttt-x7k2.paulleseul.workers.dev";
