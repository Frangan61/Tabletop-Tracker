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
      h("option", { value: "match-z", text: "Dans la partie (recommandé) — z-score vs les joueurs de CETTE partie, petit bonus" }),
      h("option", { value: "percentile", text: "Percentile — % des scores historiques du jeu battus" }),
      h("option", { value: "zscore", text: "Z-score historique — écart à la moyenne en écarts-types (clampé à 3)" })
    );
    pm.value = ["match-z", "percentile", "zscore"].includes(s.scoring.perfMode) ? s.scoring.perfMode : "match-z";
    const pc = h("input", { id: "s-pc", type: "number", step: "0.5", min: "0", value: String(s.scoring.perfCoef != null ? s.scoring.perfCoef : 10) });
    const zd = h("input", { id: "s-zd", type: "number", step: "0.5", min: "1", value: String(s.scoring.matchZDiv != null ? s.scoring.matchZDiv : 6) });
    const sw = h("input", { id: "s-sw", type: "checkbox" });
    sw.checked = s.scoring.softWeight !== false;

    main.appendChild(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Formule de points (dynamique)" }),
      h("p", { class: "muted small", html: "Pour chaque partie : <b>points = (points de rang + perf) × poids du jeu</b> (si le multiplicateur est activé ; par défaut le poids est <b>adouci</b> : complexité 1–5 ramenée à 1–3). Points de rang par défaut : <b>10 / 8 / 7 / 6 / 5 / 4</b> (aplatis).<br><b>Mode « dans la partie » (recommandé)</b> : la perf est le <b>z-score du score dans la partie en cours</b> (écart à la moyenne des joueurs de la partie, en écarts-types), divisé par le diviseur — c'est un <b>petit bonus</b> qui récompense les belles parties sans creuser d'écart entre joueurs, et qui marche dès la 1ʳᵉ partie (idéal pour les jeux « course à N points »).<br><b>Percentile / Z-score historique</b> : la perf compare le score à <b>tous les scores des parties précédentes de ce même jeu</b> (0 si pas encore d'historique). Les ex-aequo partagent le même rang." }),
      h("div", null, h("label", { for: "s-rankpoints", text: "Points par rang (1er, 2e, 3e, … séparés par des virgules)" }), rp),
      h("div", { class: "grid cols-4", style: "grid-template-columns: 1fr 2fr 1fr 1fr" },
        h("div", null, h("label", { for: "s-cm", text: "Multiplier par le poids BGG (complexité)" }), cm),
        h("div", null, h("label", { for: "s-pm", text: "Mode de calcul de la perf" }), pm),
        h("div", null, h("label", { for: "s-pc", text: "Coefficient perf (points max)" }), pc),
        h("div", null, h("label", { for: "s-zd", text: "Diviseur du z (mode « dans la partie »)" }), zd)
      ),
      h("div", null, h("label", { style: "display:inline-flex;gap:6px;align-items:center;cursor:pointer" }, sw, " Poids adouci : la complexité BGG (1–5) est ramenée à 1–3 avant multiplication — resserre les écarts entre joueurs")),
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
            st.scoring.matchZDiv = parseFloat(zd.value) || 6;
            st.scoring.softWeight = sw.checked;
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
    ));

    main.appendChild(h("div", { class: "panel" },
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
    ));

    // Import d'une partie partagée via code (TTT1:...)
    const codeIn = h("textarea", { id: "share-code", placeholder: "Colle ici le code reçu (TTT1:… une partie, TTT2:… plusieurs / une journée)…", style: "min-height:90px" });
    main.appendChild(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "📥 Importer un code partagé" }),
      h("p", { class: "muted small", text: "Un ami t'a envoyé un code (bouton 🔗 Partager sur une partie ou sur une journée dans l'onglet Historique) ? Colle-le ici : TTT1:… = une partie, TTT2:… = plusieurs d'un coup. Jeux et joueurs créés automatiquement s'ils n'existent pas, points recalculés avec ton historique." }),
      codeIn,
      h("div", { class: "btn-row" }, h("button", {
        text: "Importer ce code",
        onclick: function () {
          try {
            const r = TTT.share.importMatchCode(state(), codeIn.value, TTT.store);
            if (r.duplicate) {
              alert(r.multi ? "Toutes ces parties sont déjà dans ta base." : "Cette partie est déjà dans ta base.");
              return;
            }
            if (r.multi) {
              const parts = [r.imported + " partie(s) importée(s) ✅" + (r.duplicates ? " · " + r.duplicates + " doublon(s) ignoré(s)" : "")];
              if (r.createdGames) parts.push(r.createdGames + " jeu(x) ajouté(s)");
              if (r.updatedGames) parts.push(r.updatedGames + " jeu(x) rectifié(s)");
              if (r.createdPlayers.length) parts.push("joueur(s) créé(s) : " + r.createdPlayers.join(", "));
              location.href = "index.html?msg=" + encodeURIComponent(parts.join(" · "));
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
    ));

    // À propos : version + patch notes complètes
    main.appendChild(h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "ℹ️ À propos" }),
      h("p", { class: "muted small", text: "Version de l'app : v" + TTT.util.APP_VERSION + (window.Capacitor ? " (APK Android autonome)" : " (PWA / navigateur)") }),
      h("button", { class: "secondary", text: "📜 Patch notes (toutes les versions)", onclick: () => TTT.dom.changelogDialog("📜 Patch notes", TTT.CHANGELOG) })
    ));

    // Reset des scores globaux (toutes les parties), protégé par mot de passe (hash SHA-256 côté client)
    const RESET_PASSWORD_SHA256 = "47640e5f52b61369ed665d52e51fcd0d0577385d0d531b8eb91018ecb947df5d";
    main.appendChild(h("div", { class: "panel", style: "border-color: var(--danger)" },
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
    ));
  });
})();
