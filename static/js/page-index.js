(function () {
  "use strict";
  const { h, clear, fmtDate, fmt1, fmtPct, rankBadge, playerLink, playerDot, gameLink, fmtEntryResult, shareButton } = TTT.dom;
  const { state, daysAgoFilter, boot } = TTT.util;

  boot("index", function (main) {
    // v1.3.1 : bandeau si des parties des amis viennent d'arriver par la synchro
    try {
      const nNew = TTT.sync && TTT.sync.configured() ? TTT.sync.newMatchesCount() : 0;
      if (nNew > 0) {
        main.appendChild(h("div", { class: "panel", style: "text-align:center" },
          h("p", { style: "margin:0", text: "🎉 " + nNew + " nouvelle(s) partie(s) reçue(s) de tes amis — classements et stats mis à jour !" })));
        TTT.sync.clearNewMatches();
      }
    } catch (e) {}
    const s = state();
    main.appendChild(h("h1", { text: "Classement général" }));

    // v1.3.0 : « On joue à quoi ce soir ? » + jeu du mois
    const sugPanel = h("div", { class: "panel" });
    const sugN = h("input", { type: "number", min: "1", max: "20", placeholder: "ex : 4", style: "width:110px" });
    // v1.5.9 : temps disponible + complexité max (poids BGG 1-5)
    const sugT = h("input", { type: "number", min: "5", max: "600", step: "5", placeholder: "ex : 90", style: "width:110px" });
    const sugC = h("select", null,
      h("option", { value: "0", text: "Peu importe" }),
      h("option", { value: "2", text: "Léger (poids ≤ 2)" }),
      h("option", { value: "3", text: "Moyen (poids ≤ 3)" }),
      h("option", { value: "3.5", text: "Costaud (poids ≤ 3.5)" }),
      h("option", { value: "4", text: "Expert max (poids ≤ 4)" })
    );
    const sugOut = h("div");
    function suggestGames() {
      sugOut.textContent = "";
      const n = parseInt(sugN.value, 10);
      if (!n || n < 1) {
        sugOut.appendChild(h("p", { class: "muted small", text: "Indique combien vous êtes ce soir, l'appli suggère les jeux de ta collection adaptés, en privilégiant ceux qui prennent la poussière. 😄" }));
        return;
      }
      const cands = [];
      const tmax = parseInt(sugT.value, 10);
      const cmax = parseFloat(sugC.value);
      for (const g of s.games) {
        const min = g.minPlayers ? parseInt(g.minPlayers, 10) : null;
        const max = g.maxPlayers ? parseInt(g.maxPlayers, 10) : null;
        const fits = (min === null && max === null) || (min !== null && min <= n && (max === null || n <= max)) || g.bestPlayers === n;
        if (!fits) continue;
        // v1.5.9 : exclut les jeux trop longs ou trop complexes pour ce soir
        const dur = g.duration ? parseInt(g.duration, 10) : null;
        if (tmax && dur && dur > tmax) continue;
        if (cmax && g.complexity && parseFloat(g.complexity) > cmax) continue;
        const ms = s.matches.filter((m) => m.gameId === g.id);
        const last = ms.length ? ms.map((m) => m.date).sort().pop() : null;
        cands.push({ g: g, count: ms.length, last: last });
      }
      cands.sort((a, b) => (a.last || "0000-00-00").localeCompare(b.last || "0000-00-00") || (b.g.favorite ? 1 : 0) - (a.g.favorite ? 1 : 0));
      const top = cands.slice(0, 3);
      if (!top.length) {
        sugOut.appendChild(h("p", { class: "muted small", text: "Aucun jeu de ta collection ne rentre dans ces critères (" + n + " joueur(s)" + (tmax ? ", " + tmax + " min max" : "") + (cmax ? ", poids ≤ " + cmax : "") + "). Assouplis le temps ou la complexité, ou ajoute-le via la recherche BGG !" }));
        return;
      }
      top.forEach((c) => {
        const days = c.last ? Math.max(1, Math.round((Date.now() - new Date(c.last + "T00:00:00").getTime()) / 86400000)) : null;
        sugOut.appendChild(h("div", { class: "btn-row", style: "margin:4px 0" },
          h("a", { class: "btn", href: "new-match.html?game=" + encodeURIComponent(c.g.id), text: "▶ " + (c.g.favorite ? "⭐ " : "") + c.g.name }),
          h("span", { class: "muted small", text: (c.last ? days + " jours sans y jouer · " : "jamais joué ! · ") + c.count + " partie(s)" + (c.g.duration ? " · " + c.g.duration + " min" : "") + (c.g.complexity ? " · poids " + c.g.complexity : "") })
        ));
      });
    }
    sugN.addEventListener("input", suggestGames);
    sugT.addEventListener("input", suggestGames);
    sugC.addEventListener("change", suggestGames);
    sugPanel.appendChild(h("div", { class: "form-row" },
      h("div", null, h("label", { for: "sug-n", text: "Joueurs présents :" }), sugN),
      h("div", null, h("label", { for: "sug-t", text: "Temps dispo (min) :" }), sugT),
      h("div", null, h("label", { for: "sug-c", text: "Complexité max :" }), sugC)));
    sugPanel.appendChild(sugOut);
    suggestGames();
    // Jeu du mois (calcul local, aucune lecture en ligne)
    const month = new Date().toISOString().slice(0, 7);
    const monthCounts = {};
    for (const m of s.matches) {
      if (String(m.date).slice(0, 7) === month) monthCounts[m.gameId] = (monthCounts[m.gameId] || 0) + 1;
    }
    const monthArr = Object.keys(monthCounts)
      .map((gid) => ({ g: s.games.find((x) => x.id === gid), n: monthCounts[gid] }))
      .filter((x) => x.g)
      .sort((a, b) => b.n - a.n);
    if (monthArr.length) {
      sugPanel.appendChild(h("p", { class: "muted small", style: "margin:10px 0 0", text: "📅 Jeu du mois (" + month + ") : " }));
      monthArr.slice(0, 3).forEach((x, i) => {
        sugPanel.appendChild(h("p", { style: "margin:2px 0", text: (i === 0 ? "🏆 " : "· ") + x.g.name + " — " + x.n + " partie(s) ce mois-ci" }));
      });
    } else {
      sugPanel.appendChild(h("p", { class: "muted small", style: "margin:10px 0 0", text: "📅 Pas encore de partie ce mois-ci — à vous de jouer !" }));
    }


    if (!s.players.length) {
      main.appendChild(h("div", { class: "empty" },
        h("p", { text: "Bienvenue ! Aucun joueur pour l'instant." }),
        h("p", null, h("a", { href: "players.html", text: "Ajoute ton premier joueur" }), " puis ", h("a", { href: "games.html", text: "un jeu" }), ", et enregistre ta ", h("a", { href: "new-match.html", text: "première partie" }), ".")
      ));
      return;
    }

    const selected = new Set();
    let compareMode = "points"; // v1.3.4 : bascule Points / ELO dans la comparaison

    const toolbar = h("div", { class: "toolbar" },
      h("label", { for: "period", text: "Période :", style: "margin:0" }),
      h("select", { id: "period" },
        h("option", { value: "all", text: "Depuis toujours" }),
        h("option", { value: "30", text: "30 derniers jours" }),
        h("option", { value: "90", text: "3 derniers mois" }),
        h("option", { value: "365", text: "12 derniers mois" })
      ),
      h("label", { for: "mode", text: "Formule :", style: "margin:0" }),
      h("select", { id: "mode" },
        h("option", { value: "full", text: "Complète (rang + perf score × poids BGG)" }),
        h("option", { value: "podium", text: "Podium seul (rang × poids BGG, sans bonus de score)" })
      ),
      h("label", { for: "cat", text: "Catégorie :", style: "margin:0" }),
      h("select", { id: "cat" },
        h("option", { value: "versus", text: "⚔️ Compétitif (défaut — 3+ joueurs)" }),
        h("option", { value: "duel", text: "🏓 Duel 1v1 (strictement 2 joueurs)" }),
        h("option", { value: "coop", text: "🤝 Coopératif (3+ joueurs)" }),
        h("option", { value: "duo", text: "👥 Duo (coop à 2 joueurs)" }),
        h("option", { value: "all", text: "📊 Tout" })
      ),
      h("button", { class: "secondary", text: "Tout cocher", onclick: () => { s.players.forEach((p) => selected.add(p.id)); renderBoard(); } }),
      h("button", { class: "secondary", text: "Tout décocher", onclick: () => { selected.clear(); renderBoard(); } }),
      h("span", { id: "sel-count", class: "muted small" })
    );
    main.appendChild(toolbar);

    const panel = h("div", { class: "panel" });
    main.appendChild(panel);
    const comparePanel = h("div", null);
    main.appendChild(comparePanel);
    // v1.3.0 : panneau ELO (v1.4.0 : replié par défaut)
    const eloBox = TTT.dom.collapse("♟️ Classement ELO", false, { sub: "système d'échecs, départ 1000" });
    main.appendChild(eloBox.wrap);
    function renderElo(filter) {
      const rows = TTT.stats.eloBoard(s, filter);
      eloBox.wrap.style.display = (!rows.length || rows.every((r) => r.matches === 0)) ? "none" : "";
      clear(eloBox.body);
      eloBox.body.appendChild(h("p", { class: "muted small", style: "margin-top:0", text: "Système d'échecs (départ 1000) : battre un joueur mieux classé rapporte gros, perdre contre un moins bien classé coûte cher. Les parties coop ne comptent pas." }));
      const t = h("table", null,
        h("tr", null, h("th", { text: "Rang" }), h("th", { text: "Joueur" }), h("th", { class: "num", text: "ELO" }), h("th", { class: "num", text: "Parties" }))
      );
      rows.forEach((r) => {
        t.appendChild(h("tr", null,
          h("td", null, rankBadge(r.rank)),
          h("td", null, playerLink(s, r.playerId)),
          h("td", { class: "num", text: String(r.elo) }),
          h("td", { class: "num", text: String(r.matches) })
        ));
      });
      eloBox.body.appendChild(t);
    }

    function currentFilter() {
      const v = toolbar.querySelector("#period").value;
      const days = parseInt(v, 10);
      const pf = v === "all" || isNaN(days) ? null : daysAgoFilter(days);
      const cf = TTT.scoring.categoryFilter(s, toolbar.querySelector("#cat").value);
      return (m) => (!pf || pf(m)) && (!cf || cf(m));
    }

    function currentMode() {
      return toolbar.querySelector("#mode").value === "podium" ? "podium" : "full";
    }

    function renderBoard() {
      clear(panel);
      const filter = currentFilter();
      const mode = currentMode();
      const rows = TTT.scoring.leaderboard(s, filter, mode);
      toolbar.querySelector("#sel-count").textContent = selected.size ? selected.size + " joueur(s) sélectionné(s) — comparatif ci-dessous" : "Coche des joueurs pour les comparer";
      if (!rows.length || rows.every((r) => r.matches === 0)) {
        panel.appendChild(h("p", { class: "muted", text: "Aucune partie sur cette période." }));
      } else {
        const table = h("table", null,
          h("tr", null,
            h("th", { text: "✓" }), h("th", { text: "Rang" }), h("th", { text: "Joueur" }), h("th", { class: "num", text: "Points" }),
            h("th", { class: "num", text: "Parties" }), h("th", { class: "num", text: "Victoires" }),
            h("th", { class: "num", text: "% victoires" }), h("th", { class: "num", text: "Podiums" })
          )
        );
        rows.forEach((r) => {
          const cb = h("input", { type: "checkbox" });
          cb.checked = selected.has(r.playerId);
          cb.addEventListener("change", () => {
            if (cb.checked) selected.add(r.playerId); else selected.delete(r.playerId);
            renderBoard();
          });
          table.appendChild(h("tr", null,
            h("td", null, cb),
            h("td", null, rankBadge(r.rank)),
            h("td", null, playerLink(s, r.playerId)),
            h("td", { class: "num", text: fmt1(r.points) }),
            h("td", { class: "num", text: String(r.matches) }),
            h("td", { class: "num", text: String(r.wins) }),
            h("td", { class: "num", text: r.matches ? fmtPct(r.winRate) : "—" }),
            h("td", { class: "num", text: String(r.podiums) })
          ));
        });
        panel.appendChild(table);
      }
      renderCompare(filter, mode);
      renderElo(filter);
    }

    function renderCompare(filter, mode) {
      clear(comparePanel);
      const ids = s.players.filter((p) => selected.has(p.id)).map((p) => p.id);
      if (ids.length < 2) return;
      comparePanel.appendChild(h("h2", { text: "⚖️ Comparaison (" + ids.length + " joueurs)" }));
      // v1.3.4 : bascule Points / ELO pour ne pas surcharger la page
      const btnPts = h("button", { text: "📊 Points", onclick: function () { compareMode = "points"; renderCompare(filter, mode); } });
      const btnElo = h("button", { text: "♟️ ELO", onclick: function () { compareMode = "elo"; renderCompare(filter, mode); } });
      btnPts.className = compareMode === "points" ? "" : "secondary";
      btnElo.className = compareMode === "elo" ? "" : "secondary";
      comparePanel.appendChild(h("div", { class: "btn-row" }, btnPts, btnElo));
      const wrap = h("div");
      comparePanel.appendChild(wrap);
      if (compareMode === "elo") renderCompareElo(wrap, ids, filter);
      else renderComparePoints(wrap, ids, filter, mode);
      if (ids.length === 2) renderH2H(comparePanel, ids[0], ids[1], filter);
    }

    function renderComparePoints(wrap, ids, filter, mode) {
      // Comparaison équitable : uniquement les parties où TOUS les joueurs cochés étaient présents
      const data = TTT.stats.comparePlayers(s, ids, filter, mode, true);
      const maxPts = Math.max.apply(null, data.map((d) => d.points).concat([1]));
      wrap.appendChild(h("p", { class: "muted small", text: "Base équitable : seules les " + (data[0] ? data[0].matches : 0) + " partie(s) où tous les joueurs cochés étaient présents ensemble sont comptées (les parties avec d'autres joueurs en plus comptent aussi)." }));
      const bars = h("div", { class: "panel" });
      data.forEach((d) => {
        bars.appendChild(h("div", { class: "cmp-row" },
          h("span", { class: "cmp-name" }, playerDot(d.player), " " + d.player.name),
          h("div", { class: "bar" }, h("div", { class: "bar-fill", style: "width:" + Math.round((d.points / maxPts) * 100) + "%;background:" + (d.player.color || "#4363d8") })),
          h("span", { class: "cmp-val", text: fmt1(d.points) + " pts" })
        ));
      });
      wrap.appendChild(bars);
      const metrics = [
        ["Points", (d) => fmt1(d.points)],
        ["Parties", (d) => String(d.matches)],
        ["Victoires", (d) => String(d.wins)],
        ["% victoires", (d) => (d.matches ? fmtPct(d.winRate) : "—")],
        ["Podiums", (d) => String(d.podiums)],
        ["Rang moyen", (d) => (d.avgRank == null ? "—" : String(d.avgRank))],
        ["Meilleur score", (d) => (d.bestScore == null ? "—" : String(d.bestScore))],
        ["Série en cours", (d) => String(d.currentStreak) + " 🔥"],
      ];
      const t = h("table", null,
        h("tr", null, h("th", { text: "" }), data.map((d) => h("th", null, playerDot(d.player), " " + d.player.name)))
      );
      metrics.forEach(([label, f]) => {
        t.appendChild(h("tr", null, h("th", { text: label, style: "text-transform:none" }), data.map((d) => h("td", { class: "num", text: f(d) }))));
      });
      wrap.appendChild(h("div", { class: "panel" }, t));
      if (data.some((d) => d.evolution.length >= 2)) {
        wrap.appendChild(h("h2", { text: "Évolution comparée des points cumulés" }));
        const canvas = h("canvas", { class: "chart" });
        wrap.appendChild(canvas);
        const draw = () => TTT.charts.drawMultiLineChart(canvas, data.map((d) => ({ label: d.player.name, color: d.player.color, points: d.evolution.map((e) => e.y) })));
        requestAnimationFrame(draw);
        window.addEventListener("resize", TTT.util.debounce(draw, 200));
      }
    }

    function renderCompareElo(wrap, ids, filter) {
      // v1.3.4 : ELO des joueurs cochés, sur les parties compétitives communes
      const cf = TTT.stats.commonFilter(ids);
      const f = function (m) { return (!filter || filter(m)) && cf(m); };
      const hist = ids.map(function (id) {
        return { id: id, player: s.players.find(function (x) { return x.id === id; }), h: TTT.stats.eloHistory(s, id, f) };
      });
      const cur = function (x) { return x.h.length ? x.h[x.h.length - 1].elo : 1000; };
      const maxElo = Math.max.apply(null, hist.map(cur).concat([1001]));
      wrap.appendChild(h("p", { class: "muted small", text: "ELO type échecs (départ 1000), calculé sur les parties compétitives où tous les joueurs cochés étaient présents — coop et duo exclues." }));
      const bars = h("div", { class: "panel" });
      hist.slice().sort(function (a, b) { return cur(b) - cur(a); }).forEach(function (x) {
        bars.appendChild(h("div", { class: "cmp-row" },
          h("span", { class: "cmp-name" }, playerDot(x.player), " " + x.player.name),
          h("div", { class: "bar" }, h("div", { class: "bar-fill", style: "width:" + Math.max(4, Math.round((cur(x) / maxElo) * 100)) + "%;background:" + (x.player.color || "#4363d8") })),
          h("span", { class: "cmp-val", text: String(cur(x)) })
        ));
      });
      wrap.appendChild(bars);
      const t = h("table", null,
        h("tr", null, h("th", { text: "" }), hist.map(function (x) { return h("th", null, playerDot(x.player), " " + x.player.name); }))
      );
      const rows = [
        ["ELO actuel", function (x) { return String(cur(x)); }],
        ["Parties compétitives communes", function (x) { return String(x.h.length); }],
        ["Δ depuis la 1ʳᵉ", function (x) { return x.h.length >= 2 ? ((cur(x) - x.h[0].elo > 0 ? "+" : "") + (cur(x) - x.h[0].elo)) : "—"; }]
      ];
      rows.forEach(function (r) {
        t.appendChild(h("tr", null, h("th", { text: r[0], style: "text-transform:none" }), hist.map(function (x) { return h("td", { class: "num", text: r[1](x) }); })));
      });
      wrap.appendChild(h("div", { class: "panel" }, t));
      if (hist.some(function (x) { return x.h.length >= 2; })) {
        wrap.appendChild(h("h2", { text: "Évolution comparée de l'ELO" }));
        const canvas = h("canvas", { class: "chart" });
        wrap.appendChild(canvas);
        const draw = function () { TTT.charts.drawMultiLineChart(canvas, hist.map(function (x) { return { label: x.player.name, color: x.player.color, points: x.h.map(function (e) { return e.elo; }) }; })); };
        requestAnimationFrame(draw);
        window.addEventListener("resize", TTT.util.debounce(draw, 200));
      }
    }

    function renderH2H(container, idA, idB, filter) {
      const a = s.players.find((p) => p.id === idA);
      const b = s.players.find((p) => p.id === idB);
      const duel = TTT.stats.headToHead(s, idA, idB, filter);
      container.appendChild(h("h2", { text: "⚔️ Face-à-face : " + a.name + " vs " + b.name }));
      if (!duel.total) {
        container.appendChild(h("p", { class: "muted", text: "Ces deux joueurs ne se sont jamais affrontés." }));
        return;
      }
      const cards = h("div", { class: "grid cols-2" },
        h("div", { class: "stat-card" },
          h("div", { class: "label", text: a.name + " gagne" }),
          h("div", { class: "value", text: duel.winsA + " / " + duel.total }, h("span", { class: "sub", text: "sur " + duel.total + " partie(s) communes" }))
        ),
        h("div", { class: "stat-card" },
          h("div", { class: "label", text: b.name + " gagne" }),
          h("div", { class: "value", text: duel.winsB + " / " + duel.total }, h("span", { class: "sub", text: duel.ties ? duel.ties + " match nul" + (duel.ties > 1 ? "s" : "") : "" }))
        ),
        h("div", { class: "stat-card" },
          h("div", { class: "label", text: "Score brut moyen" }),
          h("div", { class: "value", style: "font-size:19px", text: a.name + " " + duel.avgScoreA + " — " + b.name + " " + duel.avgScoreB })
        ),
        h("div", { class: "stat-card" },
          h("div", { class: "label", text: "Points gagnés en duel" }),
          h("div", { class: "value", style: "font-size:19px", text: a.name + " " + fmt1(duel.ptsA) + " — " + b.name + " " + fmt1(duel.ptsB) }, h("div", { class: "sub", text: "dernier duel le " + fmtDate(duel.last) }))
        )
      );
      container.appendChild(cards);
      const t = h("table", null,
        h("tr", null, h("th", { text: "Date" }), h("th", { text: "Jeu" }), h("th", { class: "num", text: a.name }), h("th", { class: "num", text: b.name }))
      );
      duel.matches.slice().reverse().forEach((c) => {
        const winA = c.a.rank < c.b.rank;
        t.appendChild(h("tr", null,
          h("td", { text: fmtDate(c.match.date) }),
          h("td", null, c.game ? gameLink(s, c.game.id) : "?"),
          h("td", { class: "num", text: (winA ? "👑 " : "") + c.a.score + " (rang " + c.a.rank + ")" }),
          h("td", { class: "num", text: (!winA && c.a.rank !== c.b.rank ? "👑 " : "") + c.b.score + " (rang " + c.b.rank + ")" })
        ));
      });
      container.appendChild(h("div", { class: "panel" }, t));
    }

    toolbar.querySelector("#period").addEventListener("change", renderBoard);
    toolbar.querySelector("#mode").addEventListener("change", renderBoard);
    toolbar.querySelector("#cat").addEventListener("change", renderBoard);
    renderBoard();

    // v1.4.1 : dernières parties en section repliable, comme le reste de la page
    const recentBox = TTT.dom.collapse("🕹 Dernières parties", false, { sub: "les 5 dernières" });
    main.appendChild(recentBox.wrap);
    const recent = s.matches.slice(-5).reverse();
    if (!recent.length) {
      recentBox.body.appendChild(h("p", { class: "muted", text: "Aucune partie enregistrée. " }, h("a", { href: "new-match.html", text: "Enregistre la première !" })));
    } else {
      const grid = h("div", { class: "grid cols-2" });
      recent.forEach((m) => {
        const entries = m.entries.slice().sort((a, b) => a.rank - b.rank);
        const card = h("div", { class: "panel match-card" },
          h("div", { class: "head" }, h("span", { class: "title" }, gameLink(s, m.gameId)), h("span", null, h("span", { class: "muted small", text: fmtDate(m.date) }), " ", shareButton(s, m.id))),
          h("ul", null, entries.map((e) => {
            return h("li", null,
              h("span", null, rankBadge(e.rank), " ", playerLink(s, e.playerId)),
              h("span", null, h("span", { class: "muted", text: fmtEntryResult(m, e) + " · " }), h("b", { text: fmt1(e.points) + " pts" }), e.isRecord ? h("span", { class: "badge-record", text: " ★ record" }) : null)
            );
          }))
        );
        grid.appendChild(card);
      });
      recentBox.body.appendChild(grid);
    }

    // v1.4.0 : suggestions et jeu du mois, repliées en bas de page
    const sugBox = TTT.dom.collapse("🎲 On joue à quoi ce soir ?", false, { sub: "3 suggestions + jeu du mois" });
    sugBox.body.appendChild(sugPanel);
    main.appendChild(sugBox.wrap);
  });
})();
