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

    main.appendChild(h("div", { class: "panel" },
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
      main.appendChild(h("div", { class: "panel" },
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
      ));
    })();

    // Import d'une partie partagée via code (TTT1:...)
    const codeIn = h("textarea", { id: "share-code", placeholder: "Colle ici le code reçu, il commence par TTT1:…", style: "min-height:90px" });
    main.appendChild(h("div", { class: "panel" },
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
