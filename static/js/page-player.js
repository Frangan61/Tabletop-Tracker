(function () {
  "use strict";
  const { h, clear, fmtDate, fmt1, fmtPct, rankBadge, gameLink, playerDot, fmtEntryResult, shareButton, deleteMatchButton } = TTT.dom;
  const { state, boot } = TTT.util;

  boot("players", function (main) {
    const id = new URLSearchParams(location.search).get("id");
    const s = state();
    const stats = id ? TTT.stats.playerStats(s, id) : null;
    if (!stats || !stats.player) {
      main.appendChild(h("div", { class: "empty" }, h("p", { text: "Joueur introuvable. " }, h("a", { href: "players.html", text: "Retour à la liste" }))));
      return;
    }
    const p = stats.player;

    const head = h("div", { class: "panel" },
      h("div", { class: "player-header" },
        playerDot(p),
        h("h1", { text: p.name }),
        h("span", { class: "muted", text: stats.globalRank ? "Rang général : #" + stats.globalRank : "" })
      )
    );
    main.appendChild(head);

    const cards = h("div", { class: "grid cols-5" },
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "Parties" }), h("div", { class: "value", text: String(stats.matches) })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "Victoires" }), h("div", { class: "value", text: String(stats.wins) }), h("div", { class: "sub", text: fmtPct(stats.winRate) + " · " + stats.podiums + " podiums" })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "Points pondérés (⚔️ compétitif)" }), h("div", { class: "value", text: fmt1(stats.totalPoints) })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "🤝 Coopératif" }), h("div", { class: "value", text: stats.coop.matches ? stats.coop.wins + "V/" + stats.coop.losses + "D" : "—" }), h("div", { class: "sub", text: stats.coop.matches ? fmtPct(stats.coop.winRate) + " de victoires · " + stats.coop.matches + " parties" : "aucune partie coop" })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "🏓 À 2 joueurs" }), h("div", { class: "value", text: stats.duel.matches ? stats.duel.wins + "V/" + stats.duel.losses + "D" : "—" }), h("div", { class: "sub", text: stats.duel.matches ? fmtPct(stats.duel.winRate) + " de victoires · " + stats.duel.matches + " parties duel/duo" : "aucune partie à 2" })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "Série en cours" }), h("div", { class: "value", text: stats.streaks.current + " 🔥" }), h("div", { class: "sub", text: "Record : " + stats.streaks.longest })),
      h("div", { class: "stat-card" }, h("div", { class: "label", text: "Records perso" }), h("div", { class: "value", text: String(stats.recordsCount) + " ★" }))
    );
    main.appendChild(cards);

    main.appendChild(h("h2", { text: "Records & meilleures performances" }));
    const rec = h("div", { class: "grid cols-2" },
      h("div", { class: "stat-card" },
        h("div", { class: "label", text: "Meilleur score brut" }),
        stats.bestScore
          ? h("div", { class: "value", text: String(stats.bestScore.score) }, " ", h("span", { class: "small muted", text: "sur " + (stats.bestScore.game ? stats.bestScore.game.name : "?") + " le " + fmtDate(stats.bestScore.date) }))
          : h("div", { class: "value", text: "—" })
      ),
      h("div", { class: "stat-card" },
        h("div", { class: "label", text: "Meilleure partie (points)" }),
        stats.bestPoints
          ? h("div", { class: "value", text: fmt1(stats.bestPoints.points) + " pts" }, " ", h("span", { class: "small muted", text: "sur " + (stats.bestPoints.game ? stats.bestPoints.game.name : "?") + " le " + fmtDate(stats.bestPoints.date) }))
          : h("div", { class: "value", text: "—" })
      )
    );
    main.appendChild(rec);

    main.appendChild(h("h2", { text: "Dernières parties" }));
    const lastGrid = h("div", { class: "grid cols-2" });
    [["5 dernières", stats.last5], ["10 dernières", stats.last10]].forEach(([label, st]) => {
      lastGrid.appendChild(h("div", { class: "stat-card" },
        h("div", { class: "label", text: label }),
        st
          ? h("div", null,
              h("div", { class: "value", text: fmt1(st.avgPoints) + " pts", style: "font-size:20px" }, h("div", { class: "sub", text: "moyenne de points" })),
              h("div", { class: "sub", text: "Rang moyen : " + st.avgRank + " · Victoires : " + fmtPct(st.winRate) + " · Records : " + st.records })
            )
          : h("div", { class: "muted", text: "Pas assez de parties." })
      ));
    });
    main.appendChild(lastGrid);

    if (stats.evolution.length >= 2) {
      main.appendChild(h("h2", { text: "Évolution des points cumulés" }));
      const canvas = h("canvas", { class: "chart" });
      main.appendChild(canvas);
      const draw = () => TTT.charts.drawLineChart(canvas, stats.evolution.map((e) => ({ y: e.total })), { color: p.color || "#4363d8" });
      requestAnimationFrame(draw);
      window.addEventListener("resize", TTT.util.debounce(draw, 200));
    }

    if (stats.games.length) {
      main.appendChild(h("h2", { text: "Ses jeux" }));
      const gt = h("table", null,
        h("tr", null, h("th", { text: "Jeu" }), h("th", { class: "num", text: "Parties" }), h("th", { class: "num", text: "Rang moyen" }), h("th", { class: "num", text: "Points" }))
      );
      stats.games.slice(0, 8).forEach((g) => {
        gt.appendChild(h("tr", null,
          h("td", null, g.game ? gameLink(s, g.game.id) : "?"),
          h("td", { class: "num", text: String(g.count) }),
          h("td", { class: "num", text: String(g.avgRank) }),
          h("td", { class: "num", text: fmt1(g.totalPoints) })
        ));
      });
      const gp = h("div", { class: "panel" }, gt);
      main.appendChild(gp);
    }

    // --- Calendrier des parties : jours marqués = jour avec au moins une partie ; clic = filtre par date ---
    const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    const now = new Date();
    const todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    let calY = now.getFullYear();
    let calM = now.getMonth();
    let selectedDate = null;
    const daysSet = TTT.stats.daysWithMatches(s, p.id);

    main.appendChild(h("h2", { text: "📅 Calendrier des parties" }));
    const calPanel = h("div", { class: "panel cal-panel" });
    main.appendChild(calPanel);
    const histWrap = h("div");
    main.appendChild(histWrap);

    function renderCalendar() {
      clear(calPanel);
      calPanel.appendChild(h("div", { class: "cal-head" },
        h("button", { class: "secondary", text: "◀", title: "Mois précédent", onclick: () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCalendar(); } }),
        h("span", { class: "cal-title", text: MONTHS[calM] + " " + calY }),
        h("button", { class: "secondary", text: "▶", title: "Mois suivant", onclick: () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCalendar(); } })
      ));
      const grid = h("div", { class: "cal-grid" });
      ["L", "M", "M", "J", "V", "S", "D"].forEach((d) => grid.appendChild(h("div", { class: "cal-dow", text: d })));
      for (const week of TTT.stats.monthGrid(calY, calM)) {
        for (const d of week) {
          if (d === null) { grid.appendChild(h("div", { class: "cal-cell empty" })); continue; }
          const ds = calY + "-" + String(calM + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
          const has = daysSet.has(ds);
          const attrs = {
            class: "cal-cell" + (has ? " has" : "") + (ds === todayStr ? " today" : "") + (selectedDate === ds ? " sel" : ""),
            text: String(d),
            title: has ? "Partie(s) le " + fmtDate(ds) + " — cliquer pour filtrer" : fmtDate(ds),
          };
          if (has) attrs.onclick = () => { selectedDate = selectedDate === ds ? null : ds; renderCalendar(); renderHistory(); };
          grid.appendChild(h("div", attrs));
        }
      }
      calPanel.appendChild(grid);
      calPanel.appendChild(h("p", { class: "muted small", text: "Les jours marqués ont au moins une partie. Clique sur un jour pour filtrer l'historique ci-dessous." }));
    }

    function renderHistory() {
      clear(histWrap);
      const rows = TTT.stats.filterHistoryByDate(stats.history, selectedDate);
      histWrap.appendChild(h("h2", null,
        selectedDate ? "Historique du " + fmtDate(selectedDate) + " (" + rows.length + ") " : "Historique complet (" + stats.matches + ")",
        selectedDate ? h("button", { class: "secondary", text: "✕ tout afficher", onclick: () => { selectedDate = null; renderCalendar(); renderHistory(); } }) : null
      ));
      if (!rows.length) {
        histWrap.appendChild(h("p", { class: "muted", text: selectedDate ? "Aucune partie ce jour-là." : "Aucune partie pour l'instant." }));
        return;
      }
      const t = h("table", null,
        h("tr", null, h("th", { text: "Date" }), h("th", { text: "Jeu" }), h("th", { class: "num", text: "Score" }), h("th", { text: "Rang" }), h("th", { class: "num", text: "Points" }))
      );
      rows.forEach((hrow) => {
        t.appendChild(h("tr", null,
          h("td", { text: fmtDate(hrow.match.date) }, " ", shareButton(s, hrow.match.id), " ", deleteMatchButton(s, hrow.match.id)),
          h("td", null, gameLink(s, hrow.match.gameId)),
          h("td", { class: "num", text: hrow.match.coopResult ? (hrow.match.coopResult === "win" ? "🏆" : "💀") + (hrow.match.teamScore != null ? " " + hrow.match.teamScore : "") : String(hrow.entry.score) }),
          h("td", null, rankBadge(hrow.entry.rank)),
          h("td", { class: "num", text: fmt1(hrow.entry.points) + (hrow.entry.isRecord ? " ★" : "") })
        ));
      });
      histWrap.appendChild(h("div", { class: "panel" }, t));
    }

    renderCalendar();
    renderHistory();
  });
})();
