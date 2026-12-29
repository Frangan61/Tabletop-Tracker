(function () {
  "use strict";
  const { h, clear } = TTT.dom;
  const { state, boot } = TTT.util;

  boot("games", function (main) {
    main.appendChild(h("h1", { text: "Jeux" }));

    const s = state();

    function modeBadge(g) {
      const c = TTT.scoring.catOf(g);
      return h("span", { class: "chip", text: c === "duel" ? "🏓 duel 1v1" : c === "coop" ? "🤝 coop" : c === "duo" ? "👥 duo" : "⚔️ compétitif" });
    }

    const searchBox = h("input", { id: "bggq", type: "text", placeholder: "Rechercher sur BoardGameGeek… (ex : Catan, Wingspan)", autocomplete: "off" });
    // v1.2.8 : case "nom exact" — restreint la recherche BGG aux jeux dont le nom
    // est exactement le texte saisi (utile pour les noms tres courants).
    const fExact = h("input", { id: "bggexact", type: "checkbox" });
    // v1.2.9 : case « Extensions uniquement » — recherche les extensions BGG
    const fExp = h("input", { id: "bggexp", type: "checkbox" });
    const results = h("div", { class: "bgg-results" });
    const searchPanel = h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Recherche BGG" }),
      h("div", { class: "form-row" },
        h("div", null, h("label", { for: "bggq", text: "Nom du jeu" }), searchBox),
        h("div", null, h("label", { for: "bggexact", text: "Nom exact uniquement" }), fExact),
        h("div", null, h("label", { for: "bggexp", text: "Extensions uniquement" }), fExp),
        h("div", null, h("button", {
          text: "Rechercher",
          onclick: async function () {
            const q = searchBox.value.trim();
            if (!q) return;
            clear(results);
            results.appendChild(h("p", { class: "muted small", text: "Recherche en cours…" }));
            try {
              let items = await TTT.bgg.search(q, fExact.checked, fExp.checked);
              // v1.5.6 : « Jeu | Auteur » ne garde que les jeux du bon createur
              // (utile pour les noms tres communs, ex : « Settlement »)
              const bar = q.split(/\s*[|—–]\s*|\s+-\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
              if (bar.length > 1) {
                const dn = norm(bar[bar.length - 1]);
                const ths = await TTT.bgg.things(items.slice(0, 15).map(function (it) { return it.id; }));
                const okIds = {};
                ths.forEach(function (th) {
                  if ((th.designers || []).some(function (d) { return norm(d).indexOf(dn) !== -1 || dn.indexOf(norm(d)) !== -1; })) okIds[th.id] = true;
                });
                items = items.filter(function (it) { return okIds[it.id]; });
              }
              clear(results);
              if (!items.length) {
                results.appendChild(h("p", { class: "muted small", text: "Aucun résultat. Utilise le formulaire manuel ci-dessous." }));
                return;
              }
              // v1.5.7 : miniatures BGG (+ auteurs) pour reconnaître le jeu d'un coup d'œil
              const shown = items.slice(0, 8);
              try {
                const ths = await TTT.bgg.things(shown.map((it) => it.id));
                const byId = {};
                ths.forEach((th) => { byId[th.id] = th; });
                shown.forEach((it) => { const th = byId[it.id]; if (th) { it.thumbnail = th.thumbnail; it.designers = th.designers; } });
              } catch (eTh) {}
              shown.forEach((it) => {
                results.appendChild(h("button", {
                  class: "secondary",
                  style: "text-align:left",
                  onclick: async function () {
                    try {
                      const t = await TTT.bgg.thing(it.id);
                      fillForm(t);
                      results.scrollIntoView({ behavior: "smooth" });
                    } catch (e) {
                      alert("Fiche BGG illisible : " + e.message + "\nRemplis le formulaire à la main.");
                    }
                  }
                },
                  it.thumbnail ? h("img", { src: it.thumbnail, alt: "", style: "height:36px;width:36px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px" }) : null,
                  it.name + (it.year ? " (" + it.year + ")" : "") + (it.designers && it.designers.length ? " — " + it.designers.slice(0, 2).join(", ") : "")
                ));
              });
            } catch (e) {
              clear(results);
              results.appendChild(h("p", { class: "muted small", text: "API BGG indisponible (" + e.message + ") — saisis le jeu manuellement ci-dessous." }));
            }
          }
        }))
      ),
      results
    );
    // v1.4.0 : la recherche BGG est déplacée en bas, dans une section repliée

    const fName = h("input", { id: "gname", type: "text", placeholder: "Nom du jeu" });
    const fBgg = h("input", { id: "gbgg", type: "hidden" });
    const fComplexity = h("input", { id: "gcomplexity", type: "number", min: "1", max: "5", step: "0.1", value: "2.3" });
    const fYear = h("input", { id: "gyear", type: "number", min: "1900", max: "2100", placeholder: "Année" });
    const fMin = h("input", { id: "gmin", type: "number", min: "1", max: "20", placeholder: "Min" });
    const fMax = h("input", { id: "gmax", type: "number", min: "1", max: "20", placeholder: "Max" });
    const fDuration = h("input", { id: "gduration", type: "number", min: "5", max: "600", step: "5", placeholder: "Durée moy. (min)" });
    const fBest = h("input", { id: "gbest", type: "number", min: "1", max: "20", placeholder: "Meilleur à (nb joueurs)" });
    const fTags = h("input", { id: "gtags", type: "text", placeholder: "Tags séparés par des virgules (ex: Stratégie, Cartes, Ambiance)" });
    const fMode = h("select", { id: "gmode" },
      h("option", { value: "versus", text: "⚔️ Compétitif — scores individuels (3+ joueurs ou libre)" }),
      h("option", { value: "duel", text: "🏓 Duel 1v1 — compétitif, strictement 2 joueurs" }),
      h("option", { value: "coop", text: "🤝 Coopératif — victoire/défaite commune" }),
      h("option", { value: "duo", text: "👥 Duo — coopératif, strictement 2 joueurs" })
    );
    function autoMode() {
      const two = fMin.value === "2" && fMax.value === "2";
      const cur = fMode.value;
      if (two) fMode.value = cur === "coop" || cur === "duo" ? "duo" : "duel";
      else if (cur === "duel" || cur === "duo") fMode.value = cur === "duo" ? "coop" : "versus";
    }
    fMin.addEventListener("change", autoMode);
    fMax.addEventListener("change", autoMode);

    function fillForm(t) {
      fName.value = t.name || "";
      fBgg.value = t.id || "";
      fComplexity.value = t.complexity ? String(Math.round(t.complexity * 10) / 10) : "2.3";
      fYear.value = t.year || "";
      fMin.value = t.minPlayers || "";
      fMax.value = t.maxPlayers || "";
      fDuration.value = t.playingtime || "";
      fBest.value = t.bestPlayers || "";
      const tags = [...(t.categories || []), ...(t.mechanics || [])];
      fTags.value = tags.slice(0, 12).join(", ");
      const coopBgg = (t.categories || []).some((c) => /cooperative/i.test(c));
      const two = String(t.minPlayers) === "2" && String(t.maxPlayers) === "2";
      fMode.value = two ? (coopBgg ? "duo" : "duel") : coopBgg ? "coop" : "versus";
      if (t.image) fImg.value = t.image;
    }

    const fImg = h("input", { id: "gimg", type: "hidden" });
    const form = h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Ajouter un jeu (manuel ou pré-rempli via BGG)" }),
      h("div", null, h("label", { for: "gname", text: "Nom *" }), fName, fBgg, fImg),
      h("div", { class: "grid cols-4" },
        h("div", null, h("label", { for: "gcomplexity", text: "Complexité BGG (poids 1–5) *" }), fComplexity),
        h("div", null, h("label", { for: "gyear", text: "Année" }), fYear),
        h("div", null, h("label", { for: "gmin", text: "Joueurs min" }), fMin),
        h("div", null, h("label", { for: "gmax", text: "Joueurs max" }), fMax)
      ),
      h("div", { class: "grid cols-3", style: "grid-template-columns: 1fr 1fr 1fr" },
        h("div", null, h("label", { for: "gduration", text: "Durée moyenne (minutes)" }), fDuration),
        h("div", null, h("label", { for: "gbest", text: "👍 Meilleur à (nb joueurs, BGG « Best »)" }), fBest),
        h("div", null, h("label", { for: "gtags", text: "Tags / catégories (séparés par des virgules)" }), fTags)
      ),
      h("div", null, h("label", { for: "gmode", text: "Type de jeu (catégorie de classement)" }), fMode),
      h("div", { class: "btn-row" }, h("button", {
        text: "Ajouter le jeu",
        onclick: function () {
          if (!fName.value.trim()) { alert("Le nom du jeu est obligatoire."); return; }
          const st = state();
          TTT.store.addGame(st, {
            name: fName.value,
            bggId: fBgg.value || null,
            complexity: parseFloat(fComplexity.value) || 1,
            year: fYear.value ? parseInt(fYear.value, 10) : null,
            minPlayers: fMin.value ? parseInt(fMin.value, 10) : null,
            maxPlayers: fMax.value ? parseInt(fMax.value, 10) : null,
            duration: fDuration.value ? parseInt(fDuration.value, 10) : null,
            bestPlayers: fBest.value ? parseInt(fBest.value, 10) : null,
            mode: fMode.value,
            tags: fTags.value,
            image: fImg.value || null,
          });
          location.href = "games.html?msg=" + encodeURIComponent("Jeu « " + fName.value.trim() + " » ajouté.");
        }
      }))
    );
    // v1.4.0 : le formulaire d'ajout est déplacé en bas, dans une section repliée

    // v1.5.0 : import en lot — colle une liste de jeux (ex : lecture d'une photo de
    // ludothèque par une IA), l'appli les retrouve sur BGG et les ajoute après validation.
    const norm = function (x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); };
    const bulkIn = h("textarea", { placeholder: "Colle ici une liste de jeux, un par ligne…\nAstuce : ajoute l'auteur pour lever les ambiguïtés :\n« Settlement | Bruno Cathala » ou « Settlement — Bruno Cathala »\n(ex : la liste lue sur une photo de ta ludothèque par une IA 😄)", style: "min-height:110px" });
    const bulkOut = h("div");
    let bulkResults = [];
    async function bulkSearch() {
      const lines = bulkIn.value.split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (!lines.length) { alert("Colle d'abord une liste de jeux (un par ligne)."); return; }
      clear(bulkOut);
      bulkResults = [];
      // v1.5.5 : affiche la progression et encaisse la limite de debit BGG
      // (HTTP 202 « file d'attente » quand on enchaîne les requêtes : pause
      // entre chaque jeu, plus de tentatives cote bgg.js, et repli sur la
      // recherche large si le nom exact ne donne rien).
      const pWait = h("p", { class: "muted small", text: "🔍 Recherche en cours… 0/" + lines.length });
      bulkOut.appendChild(pWait);
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        pWait.textContent = "🔍 Recherche en cours… " + (li + 1) + "/" + lines.length;
        // v1.5.8 : « Nom du jeu | Auteur » accepte aussi « Jeu — Auteur », « Jeu – Auteur »
        // ou « Jeu - Auteur » (tirets). Si la 2e partie n'est pas un auteur BGG connu,
        // on retombe sur la recherche normale, donc rien n'est cassé.
        const parts = line.split(/\s*[|—–]\s*|\s+-\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
        const gameName = parts[0] || line;
        const designer = parts.length > 1 ? parts[parts.length - 1] : "";
        // variante sans parenthèses : « Castle Combo (Château Combo) » -> « Castle Combo »
        const gameClean = gameName.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim() || gameName;
        const stNow = state();
        if (stNow.games.some(function (x) { return norm(x.name) === norm(gameName); })) {
          bulkResults.push({ line: gameName, found: null, already: true, cb: null });
          continue;
        }
        let found = null;
        try {
          let items = [];
          const queries = [gameName, gameClean, line];
          for (const q of queries) {
            items = await TTT.bgg.search(q, true, false);
            if (items.length) break;
          }
          if (!items.length) {
            for (const q of queries) {
              items = await TTT.bgg.search(q, false, false);
              if (items.length) break;
            }
          }
          if (items.length) {
            if (designer) {
              // on interroge les fiches des 10 premiers candidats (une seule
              // requete BGG) et on ne garde que le jeu du bon createur
              try {
                const cand = items.slice(0, 10);
                const ths = await TTT.bgg.things(cand.map(function (it) { return it.id; }));
                const dn = norm(designer);
                const match = ths.find(function (th) {
                  return (th.designers || []).some(function (d) { return norm(d).indexOf(dn) !== -1 || dn.indexOf(norm(d)) !== -1; });
                });
                if (match) {
                  found = cand.find(function (it) { return String(it.id) === String(match.id); }) || match;
                  found.designers = match.designers;
                }
              } catch (eD) {}
            }
            if (!found) {
              const nl = norm(gameClean);
              const nl2 = norm(gameName);
              found = items.find(function (it) { return norm(it.name) === nl || norm(it.name) === nl2; })
                || items.find(function (it) { return norm(it.name).indexOf(nl) === 0; })
                || items.find(function (it) { return norm(it.name).indexOf(nl2) === 0; })
                || items[0];
            }
            // v1.5.7 : miniature pour vérifier d'un coup d'œil que c'est le bon jeu
            if (found && !found.designers) { found.designers = null; }
            if (found && !found.thumbnail) {
              try {
                const ths = await TTT.bgg.things([found.id]);
                if (ths.length) { found.thumbnail = ths[0].thumbnail; found.designers = found.designers || ths[0].designers; }
              } catch (eT) {}
            }
          }
        } catch (e) { found = null; }
        bulkResults.push({ line: gameName, found: found, already: false, cb: h("input", { type: "checkbox" }) });
        // v1.5.5 : petite pause pour ne pas saturer l'API BGG
        await new Promise(function (res) { setTimeout(res, 600); });
      }
      renderBulk();
    }
    function renderBulk() {
      clear(bulkOut);
      if (!bulkResults.length) return;
      const t = h("table", null,
        h("tr", null, h("th", { text: "" }), h("th", { text: "Jeu" }), h("th", { text: "Trouvé sur BGG" }))
      );
      bulkResults.forEach(function (r) {
        if (r.already) {
          t.appendChild(h("tr", null, h("td", { text: "✅" }), h("td", { text: r.line }), h("td", { class: "muted small", text: "déjà dans tes jeux" })));
        } else if (!r.found) {
          t.appendChild(h("tr", null, h("td", { text: "❌" }), h("td", { text: r.line }), h("td", { class: "muted small", text: "introuvable — vérifie l'orthographe ou précise l'auteur : « Jeu | Auteur » ou « Jeu — Auteur »" })));
        } else {
          r.cb.checked = true;
          t.appendChild(h("tr", null,
            h("td", null, r.cb),
            h("td", { text: r.line }),
            h("td", null,
              h("div", { style: "display:flex;align-items:center;gap:8px" },
                r.found.thumbnail ? h("img", { src: r.found.thumbnail, alt: "", style: "height:44px;width:44px;object-fit:cover;border-radius:6px;flex:none" }) : null,
                h("div", null,
                  h("b", { text: r.found.name }),
                  r.found.year ? " " : null,
                  r.found.year ? h("span", { class: "muted small", text: "(" + r.found.year + ")" }) : null,
                  r.found.designers && r.found.designers.length ? h("div", { class: "muted small", text: "par " + r.found.designers.join(", ") }) : null
                )
              ))
          ));
        }
      });
      bulkOut.appendChild(t);
      bulkOut.appendChild(h("p", { class: "muted small", text: "Décoche ce que tu ne veux pas, puis valide." }));
      bulkOut.appendChild(h("div", { class: "btn-row" }, h("button", { text: "✅ Valider et ajouter les jeux cochés", onclick: bulkAdd })));
    }
    async function bulkAdd() {
      let added = 0;
      for (const r of bulkResults) {
        if (!r.found || !r.cb || !r.cb.checked) continue;
        try {
          const td = await TTT.bgg.thing(r.found.id);
          const stNow = state();
          if (stNow.games.some(function (x) { return String(x.bggId || "") === String(td.id); })) continue;
          const coopBgg = (td.categories || []).some(function (c) { return /cooperative/i.test(c); });
          const two = String(td.minPlayers) === "2" && String(td.maxPlayers) === "2";
          TTT.store.addGame(stNow, {
            name: td.name || r.line,
            bggId: td.id,
            complexity: td.complexity ? Math.round(td.complexity * 10) / 10 : 1,
            year: td.year ? parseInt(td.year, 10) : null,
            minPlayers: td.minPlayers ? parseInt(td.minPlayers, 10) : null,
            maxPlayers: td.maxPlayers ? parseInt(td.maxPlayers, 10) : null,
            duration: td.playingtime ? parseInt(td.playingtime, 10) : null,
            bestPlayers: td.bestPlayers ? td.bestPlayers : null,
            mode: two ? (coopBgg ? "duo" : "duel") : (coopBgg ? "coop" : "versus"),
            tags: (td.categories || []).concat(td.mechanics || []).slice(0, 12),
            image: td.image || null,
          });
          added++;
        } catch (e) {}
      }
      location.href = "games.html?msg=" + encodeURIComponent(added + " jeu(x) ajouté(s) à ta collection 🎉");
    }
    const bulkPanel = h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "📚 Import en lot (photo de ludothèque)" }),
      h("p", { class: "muted small", text: "Prends ta ludothèque en photo et fais lire la liste des jeux par une IA (ou tape-la à la main), puis colle-la ici : chaque jeu est retrouvé sur BoardGameGeek, tu coches, tu valides, et tout est ajouté d'un coup (poids, durée, image, tags…)." }),
      bulkIn,
      h("div", { class: "btn-row" }, h("button", { text: "🔍 Rechercher sur BGG", onclick: bulkSearch })),
      bulkOut
    );

    // v1.4.0 : recherche BGG + formulaire d'ajout (v1.5.1 : replié, en haut de page)
    const addBox = TTT.dom.collapse("➕ Ajouter un jeu", !s.games.length, { sub: "recherche BoardGameGeek ou saisie manuelle" });
    addBox.body.appendChild(TTT.dom.foldPanel(searchPanel, true));
    addBox.body.appendChild(TTT.dom.foldPanel(form, false));
    addBox.body.appendChild(TTT.dom.foldPanel(bulkPanel, false));
    main.appendChild(addBox.wrap);

    const panel = h("div", { class: "panel" });
    const searchIn = h("input", { id: "gsearch", type: "text", placeholder: "🔍 Rechercher par nom ou tag dans mes jeux…", autocomplete: "off" });
    main.appendChild(h("div", { class: "toolbar" }, searchIn));
    main.appendChild(h("h2", { text: "Mes jeux (" + s.games.length + ")" }));
    main.appendChild(h("div", { class: "btn-row", style: "margin-top:-6px" }, h("button", {
      class: "secondary",
      text: "✨ Ajouter les 50 jeux populaires manquants",
      onclick: function () {
        const added = TTT.store.seedDefaultGames(state());
        location.href = "games.html?msg=" + encodeURIComponent(added ? added + " jeu(x) ajouté(s) depuis la liste de base (50 jeux populaires)." : "Tous les jeux de la liste sont déjà présents.");
      }
    })));
    main.appendChild(panel);

    function renderList() {
      clear(panel);
      const st = state();
      if (!st.games.length) {
        panel.appendChild(h("p", { class: "muted", text: "Aucun jeu enregistré." }));
        return;
      }
      const q = (searchIn.value || "").trim().toLowerCase();
      const games = q
        ? st.games.filter((g) => g.name.toLowerCase().includes(q) || (g.tags || []).some((t) => t.toLowerCase().includes(q)))
        : st.games;
      if (!games.length) {
        panel.appendChild(h("p", { class: "muted", text: "Aucun jeu ne correspond à « " + searchIn.value + " »." }));
        return;
      }
      const t = h("table", null,
        h("tr", null, h("th", { text: "Jeu" }), h("th", { text: "Tags" }), h("th", { class: "num", text: "Poids BGG" }), h("th", { class: "num", text: "Durée" }), h("th", { class: "num", text: "👍 Best" }), h("th", { class: "num", text: "Joueurs" }), h("th", { class: "num", text: "Parties" }), h("th", { text: "" }))
      );
      games.forEach((g) => {
        const count = st.matches.filter((m) => m.gameId === g.id).length;
        t.appendChild(h("tr", null,
          h("td", null, h("a", { href: "game.html?id=" + encodeURIComponent(g.id), text: (g.favorite ? "⭐ " : "") + g.name }), " ", modeBadge(g), g.bggId ? h("span", { class: "muted small", text: "  · BGG #" + g.bggId }) : null),
          h("td", null, (g.tags || []).map((tg) => h("span", { class: "chip", text: tg }))),
          h("td", { class: "num" }, h("span", { class: "weight", text: String(g.complexity) })),
          h("td", { class: "num", text: g.duration ? g.duration + " min" : "—" }) ,
          h("td", { class: "num", text: g.bestPlayers ? "👍 " + g.bestPlayers : "—" }),
          h("td", { class: "num", text: g.minPlayers && g.maxPlayers ? g.minPlayers + "–" + g.maxPlayers : "—" }),
          h("td", { class: "num", text: String(count) }),
          h("td", null, h("button", {
            class: "secondary", text: "Supprimer",
            onclick: function () {
              if (!confirm("Supprimer « " + g.name + " » ?")) return;
              try {
                TTT.store.deleteGame(state(), g.id);
                renderList();
              } catch (e) { alert(e.message); }
            }
          }))
        ));
      });
      panel.appendChild(t);
    }
    searchIn.addEventListener("input", renderList);
    renderList();

  });
})();
