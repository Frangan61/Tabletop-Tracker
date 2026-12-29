(function () {
  "use strict";
  const { h, download } = TTT.dom;
  const { state, boot } = TTT.util;

  boot("settings", function (main) {
    main.appendChild(h("h1", { text: "Paramètres" }));
    const s = state();

    const rp = h("input", { id: "s-rankpoints", type: "text", value: s.scoring.rankPoints.join(",") });
    const cm = h("input", { id: "s-cm", type: "checkbox" });
    cm.checked = !!s.scoring.complexityMultiplier;
    const pm = h("select", { id: "s-pm" },
      h("option", { value: "percentile", text: "Percentile (recommandé) — % des scores historiques battus" }),
      h("option", { value: "zscore", text: "Z-score — écart à la moyenne en écarts-types (clampé à 3)" })
    );
    pm.value = s.scoring.perfMode === "zscore" ? "zscore" : "percentile";
    const pc = h("input", { id: "s-pc", type: "number", step: "0.5", min: "0", value: String(s.scoring.perfCoef != null ? s.scoring.perfCoef : 10) });

    main.appendChild(TTT.dom.foldPanel(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Formule de points (dynamique)" }),
      h("p", { class: "muted small", html: "Pour chaque partie : <b>points = (points de rang + perf) × poids BGG du jeu</b> (si le multiplicateur est activé).<br>La <b>perf</b> compare le score brut du joueur à <b>tous les scores des parties précédentes de ce même jeu</b> : plus il est haut dans l'historique, plus elle est élevée (0 si le jeu n'a pas encore d'historique). Les ex-aequo partagent le même rang." }),
      h("div", null, h("label", { for: "s-rankpoints", text: "Points par rang (1er, 2e, 3e, … séparés par des virgules)" }), rp),
      h("div", { class: "grid cols-3", style: "grid-template-columns: 1fr 2fr 1fr" },
        h("div", null, h("label", { for: "s-cm", text: "Multiplier par le poids BGG (complexité)" }), cm),
        h("div", null, h("label", { for: "s-pm", text: "Mode de calcul de la perf" }), pm),
        h("div", null, h("label", { for: "s-pc", text: "Coefficient perf (points max)" }), pc)
      ),
      h("div", { class: "btn-row" },
        h("button", {
          text: "Enregistrer la formule",
          onclick: function () {
            const st = state();
            const arr = rp.value.split(",").map((x) => parseFloat(x.trim().replace(",", "."))).filter((x) => !isNaN(x) && x >= 0);
            if (!arr.length) { alert("Indique au moins une valeur de points de rang."); return; }
            st.scoring.rankPoints = arr;
            st.scoring.complexityMultiplier = cm.checked;
            st.scoring.perfMode = pm.value;
            st.scoring.perfCoef = parseFloat(pc.value) || 0;
            TTT.store.save(st);
            alert("Formule enregistrée. Les points des parties existantes ne changent pas automatiquement — utilise « Recalculer » juste en dessous.");
          }
        }),
        h("button", {
          class: "secondary", text: "Recalculer toutes les parties avec cette formule",
          onclick: function () {
            if (!confirm("Recalculer les points de TOUTES les parties avec la formule actuelle ?")) return;
            TTT.store.recalculateAll(state());
            alert("Points recalculés.");
            location.reload();
          }
        })
      )
    ), true));

    main.appendChild(TTT.dom.foldPanel(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Données" }),
      h("div", { class: "btn-row" },
        h("button", {
          class: "secondary", text: "Exporter en JSON",
          onclick: function () { download("tabletop-tracker-export.json", TTT.store.exportJSON(state()), "application/json"); }
        }),
        h("button", {
          class: "secondary", text: "Exporter les parties en CSV",
          onclick: function () { download("parties.csv", TTT.store.exportCSV(state()), "text/csv;charset=utf-8"); }
        }),
        h("label", { class: "btn secondary", style: "margin:0", text: "Importer un JSON", },
          h("input", {
            type: "file", accept: "application/json,.json", style: "display:none",
            onchange: function (ev) {
              const f = ev.target.files[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = function () {
                try {
                  TTT.store.importJSON(String(r.result));
                  location.href = "index.html?msg=" + encodeURIComponent("Données importées.");
                } catch (e) { alert("Import impossible : " + e.message); }
              };
              r.readAsText(f);
            }
          })
        ),
        h("button", {
          class: "danger", text: "Tout effacer",
          onclick: function () {
            if (!confirm("SUPPRIMER toutes les données (joueurs, jeux, parties) ? Cette action est irréversible.")) return;
            if (!confirm("Vraiment tout effacer ?")) return;
            localStorage.removeItem(TTT.store.KEY);
            location.href = "index.html?msg=" + encodeURIComponent("Données effacées.");
          }
        })
      )
    ), false));

    // Panneau d'installation de l'application (PWA)
    (function () {
      const standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
      const btnInstall = h("button", {
        text: "📲 Installer l'application",
        onclick: async function () {
          const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
          if (TTT.util.canInstall && TTT.util.canInstall()) {
            const ok = await TTT.util.installApp();
            if (ok) { alert("Application installée ! Tu la retrouveras sur ton écran d'accueil."); location.reload(); }
            return;
          }
          if (isIOS) {
            alert("Sur iPhone / iPad : ouvre cette page dans Safari, appuie sur le bouton Partager (carré avec flèche), puis choisis « Sur l'écran d'accueil ».");
            return;
          }
          alert("Ton navigateur n'a pas encore proposé l'installation.\nSur Chrome, patiente quelques secondes sur la page puis réessaie ; sur ordinateur, cherche l'icône d'installation dans la barre d'adresse.");
        }
      });
      const iconImg = h("img", {
        src: "icons/icon-512.png?t=" + Date.now(),
        alt: "Icone",
        style: "width:96px;height:96px;border-radius:22px;border:1px solid #ccc;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)"
      });
      main.appendChild(TTT.dom.foldPanel(h("div", { class: "panel" },
        h("h2", { style: "margin-top:0", text: "Application" }),
        h("div", { style: "display:flex;align-items:center;gap:14px;margin-bottom:12px" },
          iconImg,
          h("div", null,
            h("p", { style: "margin:0", text: "Aperçu de l'icône actuelle" }),
            h("p", { class: "muted small", style: "margin:4px 0 0", text: "L'icône installée ne se met à jour qu'en réinstallant l'app. Cet aperçu montre toujours la dernière version en ligne." })
          )
        ),
        standalone ? h("p", { class: "muted small", text: "Application installée — tu l'utilises déjà. ✔️" }) : h("div", null,
          btnInstall,
          h("p", { class: "muted small", text: "Ajoute l'application à ton écran d'accueil pour l'utiliser comme une vraie app, même hors ligne." })
        )
      ), false));
    })();

    // Import d'une partie partagée via code (TTT1:...)
    const codeIn = h("textarea", { id: "share-code", placeholder: "Colle ici le code reçu, il commence par TTT1:…", style: "min-height:90px" });
    main.appendChild(TTT.dom.foldPanel(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "📥 Importer une partie partagée" }),
      h("p", { class: "muted small", text: "Un ami t'a envoyé un code de partie (bouton 🔗 Partager sur une partie) ? Colle-le ici : la partie s'ajoute à ta base (jeu et joueurs créés automatiquement s'ils n'existent pas, points recalculés avec ton historique)." }),
      codeIn,
      h("div", { class: "btn-row" }, h("button", {
        text: "Importer ce code",
        onclick: function () {
          try {
            const r = TTT.share.importMatchCode(state(), codeIn.value, TTT.store);
            if (r.duplicate) {
              alert("Cette partie est déjà dans ta base.");
              return;
            }
            const parts = ["Partie importée ✅"];
            if (r.createdGame) parts.push("jeu « " + r.game.name + " » ajouté à ta bibliothèque (avec toutes ses infos)");
            if (r.updatedGame) parts.push("infos du jeu « " + r.game.name + " » rectifiées (poids/tags/durée/BGG…)");
            if (r.createdPlayers.length) parts.push("joueur(s) créé(s) : " + r.createdPlayers.join(", "));
            location.href = "index.html?msg=" + encodeURIComponent(parts.join(" · "));
          } catch (e) {
            alert("Import impossible : " + e.message);
          }
        }
      }))
    ), false));

    // Panneau Groupe : synchronisation automatique entre amis (Firestore, optionnelle, multi-groupes)
    (function () {
      const panel = h("div", { class: "panel" });
      function joinUI(prefix) {
        const codeIn = h("input", { type: "text", placeholder: "Code du groupe (ex : K7M2-P9XQ)", style: "text-transform:uppercase" });
        const btnJoin = h("button", { text: "Rejoindre un groupe", onclick: async function () {
          btnJoin.disabled = true;
          try {
            const nm = await TTT.sync.joinGroup(codeIn.value);
            location.href = "settings.html?msg=" + encodeURIComponent("Groupe « " + nm + " » rejoint — il est maintenant ton groupe actif.");
          } catch (e) { alert("Impossible de rejoindre : " + e.message); btnJoin.disabled = false; }
        } });
        const btnCreate = h("button", { class: "secondary", text: "➕ Créer un nouveau groupe", onclick: async function () {
          const nom = prompt("Nom du groupe (ex : Les copains du jeudi) :", "Mon groupe");
          if (!nom) return;
          btnCreate.disabled = true;
          try {
            const code = await TTT.sync.createGroup(nom);
            renderPanel();
            TTT.dom.shareDialog("Groupe « " + nom + " » créé !", "Code du groupe : " + code + " — Envoie ce code à tes amis ; chacun le tapera ici (Paramètres → Groupe → Rejoindre).");
          } catch (e) { alert("Création impossible : " + e.message); btnCreate.disabled = false; }
        } });
        const box = h("div");
        box.appendChild(codeIn);
        box.appendChild(h("div", { class: "btn-row" }, btnJoin, btnCreate));
        return box;
      }
      function renderPanel() {
        while (panel.firstChild) panel.removeChild(panel.firstChild);
        const sync = TTT.sync;
        if (!sync || !sync.configured()) {
          panel.appendChild(h("p", { class: "muted small", text: "Synchronisation entre amis à venir : le service en ligne doit d'abord être configuré (une seule fois — voir FIREBASE_SETUP.md dans le dépôt). En attendant, tes données restent 100 % locales." }));
          return;
        }
        const groups = sync.listGroups();
        if (groups.length === 0) {
          panel.appendChild(h("p", { class: "muted small", text: "Crée un groupe et partage son code à tes amis : chacun appuie sur « Synchroniser maintenant » pour recevoir les parties des autres (l'envoi est automatique). Sans le code, personne ne peut voir vos données, et chacun peut créer son propre groupe pour son propre cercle." }));
          panel.appendChild(joinUI());
          return;
        }
        panel.appendChild(h("p", { class: "muted small", text: "Tes parties et stats affichées correspondent au groupe ACTIF (marqué ci-dessous). Un groupe par cercle d'amis, et tu peux passer de l'un à l'autre quand tu veux. Réception manuelle : appuie sur « Synchroniser maintenant » pour recevoir les parties des autres (l'envoi de tes propres parties est automatique)." }));
        groups.forEach(function (grp) {
          const isActive = !!sync.getGroup() && sync.getGroup().gkey === grp.gkey;
          const box = h("div", { style: "border:1px solid var(--border,#ccc);border-radius:8px;padding:8px;margin:6px 0" });
          const line = h("p", { style: "margin:0 0 4px" },
            h("b", { text: grp.name }),
            h("span", { class: "muted", text: (isActive ? "  ·  actif ✅" : "") + "  ·  code " + sync.formatCode(grp.code) }));
          box.appendChild(line);
          if (isActive) {
            box.appendChild(h("p", { class: "muted small", style: "margin:2px 0", text: grp.lastSync ? "Dernière synchro : " + new Date(grp.lastSync).toLocaleString("fr-FR") : "Pas encore synchronisé — appuie sur « Synchroniser maintenant » pour recevoir les parties du groupe." }));
          }
          const row = h("div", { class: "btn-row" });
          if (isActive) {
            const btnSync = h("button", { text: "🔄 Synchroniser maintenant", onclick: async function () {
              btnSync.disabled = true; btnSync.textContent = "⏳ Synchronisation…";
              try {
                const r = await sync.syncNow(state());
                const parts = [];
                if (r.ok === false) parts.push(r.reason);
                else parts.push("✅ " + r.addedMatches + " partie(s) reçue(s), " + r.addedPlayers + " joueur(s), " + r.addedGames + " jeu(x), " + r.pushed + " élément(s) envoyé(s), " + r.removedMatches + " suppression(s) propagée(s).");
                alert(parts.join(" "));
                renderPanel();
              } catch (e) { alert("Synchro impossible : " + e.message); btnSync.disabled = false; btnSync.textContent = "🔄 Synchroniser maintenant"; }
            } });
            const btnCopy = h("button", { class: "secondary", text: "📋 Copier le code", onclick: async function () {
              try { await navigator.clipboard.writeText(sync.formatCode(grp.code)); btnCopy.textContent = "✅ Copié !"; } catch (e) { prompt("Code du groupe :", sync.formatCode(grp.code)); }
            } });
            row.appendChild(btnSync);
            row.appendChild(btnCopy);
          } else {
            row.appendChild(h("button", { text: "▶️ Rendre actif", onclick: function () { sync.setActive(grp.gkey); location.reload(); } }));
          }
          row.appendChild(h("button", { class: "danger", text: "Quitter", onclick: function () {
            if (!confirm("Quitter le groupe « " + grp.name + " » ? Tes parties de ce groupe restent sur ton appareil et seront remises en place si tu le rejoins à nouveau ; tu ne recevras juste plus les parties des autres.")) return;
            sync.removeGroup(grp.gkey);
            location.reload();
          } }));
          box.appendChild(row);
          panel.appendChild(box);
        });
        panel.appendChild(h("h3", { text: "Ajouter un groupe" }));
        panel.appendChild(joinUI());
      }
      renderPanel();
      const grpBox = TTT.dom.collapse("☁️ Groupe — partage automatique", true, { sub: "synchro entre amis, multi-groupes" });
      grpBox.body.appendChild(panel);
      main.appendChild(grpBox.wrap);
    })();

    // Reset des scores globaux (toutes les parties), protégé par mot de passe (hash SHA-256 côté client)
    const RESET_PASSWORD_SHA256 = "47640e5f52b61369ed665d52e51fcd0d0577385d0d531b8eb91018ecb947df5d";
    main.appendChild(TTT.dom.foldPanel(h("div", { class: "panel", style: "border-color: var(--danger)" },
      h("h2", { style: "margin-top:0", text: "Zone de danger" }),
      h("p", { class: "muted small", text: "Supprime TOUTES les parties enregistrées (classements, tops de scores, historiques). Les joueurs et les jeux sont conservés. Action protégée par mot de passe." }),
      h("div", { class: "btn-row" },
        h("button", {
          class: "danger", text: "🗑 Réinitialiser tous les scores (parties)",
          onclick: async function () {
            const st = state();
            const pw = prompt("Mot de passe requis pour supprimer les " + st.matches.length + " partie(s) :");
            if (pw === null) return;
            const hash = await TTT.util.sha256Hex(pw);
            if (hash !== RESET_PASSWORD_SHA256) { alert("Mot de passe incorrect."); return; }
            if (!confirm("Supprimer définitivement les " + st.matches.length + " partie(s) ? Joueurs et jeux conservés.")) return;
            TTT.store.resetMatches(st);
            location.href = "index.html?msg=" + encodeURIComponent("Toutes les parties ont été supprimées.");
          }
        })
      )
    ), false));
    // Patch notes : historique des mises à jour de l'application
    (function () {
      const NOTES = [
        { v: "1.5.3", t: "Correctif panneaux repliables", d: "Le repli masquait seulement certains champs (grilles et boutons résistaient) ; maintenant tout le contenu du panneau se cache et se déroule correctement." },
        { v: "1.5.2", t: "Correctif onglet Jeux", d: "Répare l'erreur « bulkPanel before initialization » apparue avec le déplacement de la section Ajouter un jeu." },
        { v: "1.5.1", t: "« Ajouter un jeu » remonte en haut", d: "Sur l'onglet Jeux, la section repliable « Ajouter un jeu » est maintenant en haut de page, suivie de la liste de tes jeux." },
        { v: "1.5.0", t: "Import en lot depuis une photo", d: "Colle une liste de jeux (ex : lue sur une photo de ta ludothèque par une IA) dans Jeux → Ajouter un jeu → Import en lot : l'appli les retrouve sur BGG et les ajoute tous d'un clic après validation." },
        { v: "1.4.1", t: "Dernières parties en dépliant", d: "Sur l'accueil, les 5 dernières parties sont maintenant dans une section repliable, comme l'ELO et les suggestions." },
        { v: "1.4.0", t: "Grand ménage : pages allégées", d: "Sections secondaires repliables partout (ELO, face-à-face, historiques, ajouts, réglages), historiques limités à 10 avec « Tout voir », extensions BGG chargées seulement à l'ouverture." },
        { v: "1.3.4", t: "Bascule Points / ELO", d: "Dans la comparaison du Classement et sur la page de chaque joueur, un switch affiche soit les points cumulés, soit l'ELO — moins de surcharge visuelle." },
        { v: "1.3.3", t: "ELO partout", d: "Colonne ELO et graphe en barres sur la page Joueurs, carte ELO et courbe d'évolution sur la page de chaque joueur." },
        { v: "1.3.2", t: "Retour des Patch Notes", d: "Ce panneau : tout l'historique des mises à jour, directement dans les Paramètres." },
        { v: "1.3.1", t: "Badge de nouvelles parties", d: "Après une synchro qui reçoit des parties de tes amis, un badge rouge apparaît sur « ⚙ Paramètres », et un bandeau t'accueille sur la page Classement. Aucune lecture cloud supplémentaire." },
        { v: "1.3.0", t: "ELO, duels et suggestions", d: "Classement ELO sur l'accueil, face-à-face et némésis sur les pages joueurs, panneau « 🎲 On joue à quoi ce soir ? » et jeu du mois." },
        { v: "1.2.10", t: "Extensions BGG", d: "Sur la page d'un jeu, ajoute ses extensions BGG en un clic (fiche pré-remplie)." },
        { v: "1.2.8 – 1.2.9", t: "Recherche BGG améliorée", d: "Cases « Nom exact uniquement » et « Extensions uniquement », résultats commençant par ta recherche affichés en premier." },
        { v: "1.2.4 – 1.2.7", t: "Fiches BGG et correctifs", d: "Mentions « Powered by BGG », version affichée en bas des Paramètres, correction de la lecture des fiches de jeux BGG." },
        { v: "1.2.3", t: "Recherche BGG via relais dédié", d: "La recherche BoardGameGeek passe par un proxy fiable, plus de blocages." },
        { v: "1.2.1", t: "Réception 100 % manuelle", d: "Les parties du groupe ne sont reçues QUE quand tu appuies sur « Synchroniser maintenant » — tes lectures cloud restent sous contrôle." },
        { v: "1.2.0", t: "Multi-groupes", d: "Plusieurs groupes de jeu (un par cercle d'amis), chacun avec son code et ses données isolées ; tu passes de l'un à l'autre depuis les Paramètres." },
        { v: "1.1.0", t: "Synchro de groupe", d: "Partage des parties entre amis via un code de groupe : l'envoi de tes parties est automatique à chaque fin de partie." },
        { v: "1.0", t: "Première version", d: "Suivi des scores, classements, tops, historiques, jeux pré-remplis depuis BGG, partage d'une partie par code." }
      ];
      const box = TTT.dom.collapse("📝 Patch Notes", false, { sub: "historique des versions" });
      NOTES.forEach(function (n) {
        box.body.appendChild(h("div", { style: "border-bottom:1px solid var(--border,#ccc);padding:8px 0" },
          h("p", { style: "margin:0", html: "<b>v" + n.v + "</b> — " + n.t }),
          h("p", { class: "muted small", style: "margin:4px 0 0", text: n.d })
        ));
      });
      main.appendChild(box.wrap);
    })();

    // Mentions BGG (exigees pour les applications publiques) et version de l'appli
    main.appendChild(h("p", { class: "muted small", style: "text-align:center;margin-top:24px" },
      h("img", { src: "https://boardgamegeek.com/favicon.ico", alt: "BGG", style: "height:16px;vertical-align:-3px;margin-right:4px", onerror: function (e) { e.target.remove(); } }),
      h("a", { href: "https://boardgamegeek.com", text: "BoardGameGeek", target: "_blank", rel: "noopener" }),
      h("span", { text: " — Powered by BGG. Infos de jeux via l'API XML de BoardGameGeek." })));
    const vLine = h("p", { class: "muted small", style: "text-align:center;margin:4px 0", text: "TableTop Tracker" + ((typeof TTT !== "undefined" && TTT.APP_VERSION) ? " v" + TTT.APP_VERSION : "") });
    main.appendChild(vLine);
    fetch("version.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.version) vLine.textContent = "TableTop Tracker v" + d.version; })
      .catch(function () {});
  });
})();
