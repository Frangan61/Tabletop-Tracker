(function (root) {
  "use strict";
  // Patch notes : la plus récente d'abord. Une phrase par nouveauté.
  root.TTT = root.TTT || {};
  root.TTT.CHANGELOG = [
    {
      version: "0.2.1",
      date: "2026-12-15",
      items: [
        "🎉 Pop-up « nouveautés » après une mise à jour + bouton 📜 Patch notes dans ⚙ Paramètres",
      ],
    },
    {
      version: "0.2.0",
      date: "2026-12-15",
      items: [
        "🔍 Recherche par préfixe sur la page Joueurs",
        "⭐ Jeux favoris affichés en premier dans la liste",
        "🔗 Partage d'une journée entière en un code TTT2: depuis l'onglet Historique (filtre par joueur optionnel)",
      ],
    },
    {
      version: "0.1.9",
      date: "2026-12-15",
      items: [
        "🗓️ Nouvel onglet Historique : calendrier filtré par joueurs et jeux, les jours correspondants s'allument",
      ],
    },
    {
      version: "0.1.8",
      date: "2026-12-14",
      items: [
        "🔍 Recherche de joueurs : les prénoms qui commencent par la saisie arrivent d'abord, liste bien ancrée",
        "📅 Calendrier : lignes uniformes (plus d'espace entre les semaines)",
      ],
    },
    {
      version: "0.1.7",
      date: "2026-12-14",
      items: [
        "🎮 Page jeu : recherche de joueurs au lieu d'une longue liste de prénoms",
        "📅 Calendrier qui ne déborde plus du cadre sur mobile",
      ],
    },
    {
      version: "0.1.6",
      date: "2026-12-14",
      items: [
        "🔏 Signature stable des APK : les mises à jour in-app s'installent sans « package conflicts »",
      ],
    },
    {
      version: "0.1.5",
      date: "2026-12-13",
      items: [
        "📅 Calendrier sur la page joueur (jours marqués, clic = filtre par date)",
        "🎮 Filtre par joueur(s) sur la page jeu : parties communes, même avec d'autres joueurs",
      ],
    },
    {
      version: "0.1.0",
      date: "2026-12-13",
      items: [
        "📱 APK Android autonome (Capacitor) : plus besoin de lancer Termux/PowerShell",
        "⬇️ Mise à jour in-app : bannière ⬇️ + téléchargement/installation directe",
        "🛡️ Tableaux en scroll horizontal et safe-area (Android 15 edge-to-edge)",
      ],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = root.TTT.CHANGELOG;
})(typeof window !== "undefined" ? window : globalThis);
