(function () {
  "use strict";
  const { h, clear, fmtDate, fmt1, fmtPct, rankBadge, gameLink, playerDot, fmtEntryResult, shareButton } = TTT.dom;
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

    // v1.3.3 : ELO du joueur (carte + courbe d'évolution)
    const eloBoard = TTT.stats.eloBoard(s);
    const myElo = eloBoard.find((r) => r.playerId === id);
    const eloHist = TTT.stats.eloHistory(s, id);
    cards.appendChild(h("div", { class: "stat-card" },
      h("div", { class: "label", text: "♟️ ELO" }),
      h("div", { class: "value", text: myElo ? String(myElo.elo) : "—" }),
      h("div", { class: "sub", text: eloHist.length ? "Rang ELO #" + (myElo ? myElo.rank : "—") + " · " + eloHist.length + " partie(s) compétitive(s)" : "aucune partie compétitive" })
    ));

    // v1.3.0 : face-a-face contre chaque autre joueur + nemesis
    const others = s.players.filter((p) => p.id !== id);
    const h2h = others.map(function (o) { return { o: o, r: TTT.stats.headToHead(s, id, o.id) }; }).filter(function (x) { return x.r.total > 0; });
    if (h2h.length) {
      const duelPanel = h("div", { class: "panel" });
      h2h.sort(function (a, b) { return b.r.total - a.r.total; });
      const byRate = function (x) { return x.r.winsA / x.r.total; };
      const nemesis = h2h.slice().sort(function (a, b) { return byRate(a) - byRate(b); })[0];
      const fav = h2h.slice().sort(function (a, b) { return byRate(b) - byRate(a); })[0];
      if (nemesis && nemesis.r.winsA < nemesis.r.winsB) duelPanel.appendChild(h("p", { class: "muted small", text: "😈 Ta némésis : " + nemesis.o.name + " (" + nemesis.r.winsB + "V–" + nemesis.r.winsA + "D contre toi)" }));
      if (fav && fav.r.winsA > fav.r.winsB) duelPanel.appendChild(h("p", { class: "muted small", text: "🎯 Ta victime préférée : " + fav.o.name + " (" + fav.r.winsA + "V–" + fav.r.winsB + "D en ta faveur)" }));
      const tt = h("table", null,
        h("tr", null, h("th", { text: "Adversaire" }), h("th", { class: "num", text: "Parties" }), h("th", { class: "num", text: "Toi" }), h("th", { class: "num", text: "Adversaire" }), h("th", { class: "num", text: "% pour toi" }))
      );
      h2h.forEach(function (x) {
        tt.appendChild(h("tr", null,
          h("td", null, playerDot(x.o), " ", h("b", { text: x.o.name })),
          h("td", { class: "num", text: String(x.r.total) }),
          h("td", { class: "num", text: String(x.r.winsA) }),
          h("td", { class: "num", text: String(x.r.winsB) }),
          h("td", { class: "num", text: Math.round((x.r.winsA / x.r.total) * 100) + "%" })
        ));
      });
      duelPanel.appendChild(tt);
      const duelBox = TTT.dom.collapse("⚔️ Face-à-face", false, { sub: "bilan contre chaque adversaire · némésis" });
      duelBox.body.appendChild(duelPanel);
      main.appendChild(duelBox.wrap);
    }

    const recBox = TTT.dom.collapse("🏆 Records & meilleures performances", false);
    main.appendChild(recBox.wrap);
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
    recBox.body.appendChild(rec);

    const lastBox = TTT.dom.collapse("📊 Forme récente", false, { sub: "moyennes des 5 et 10 dernières parties" });
    main.appendChild(lastBox.wrap);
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
    lastBox.body.appendChild(lastGrid);

    // v1.3.4 : un seul graphe d'évolution, avec bascule Points cumulés / ELO
    if (stats.evolution.length >= 2 || eloHist.length >= 2) {
      const hasPts = stats.evolution.length >= 2;
      const hasElo = eloHist.length >= 2;
      let chartMode = hasPts ? "points" : "elo";
      const title = h("h2", { text: chartMode === "elo" ? "Évolution de l'ELO" : "Évolution des points cumulés" });
      main.appendChild(title);
      const canvas = h("canvas", { class: "chart" });
      const draw = function () {
        if (chartMode === "elo") TTT.charts.drawLineChart(canvas, eloHist.map(function (e) { return { y: e.elo }; }), { color: p.color || "#4363d8" });
        else TTT.charts.drawLineChart(canvas, stats.evolution.map(function (e) { return { y: e.total }; }), { color: p.color || "#4363d8" });
      };
      if (hasPts && hasElo) {
        const btnPts = h("button", { text: "📊 Points cumulés", onclick: function () {
          chartMode = "points"; title.textContent = "Évolution des points cumulés";
          btnPts.className = ""; btnElo.className = "secondary"; draw();
        } });
        const btnElo = h("button", { class: "secondary", text: "♟️ ELO", onclick: function () {
          chartMode = "elo"; title.textContent = "Évolution de l'ELO";
          btnPts.className = "secondary"; btnElo.className = ""; draw();
        } });
        main.appendChild(h("div", { class: "btn-row" }, btnPts, btnElo));
      }
      main.appendChild(canvas);
      requestAnimationFrame(draw);
      window.addEventListener("resize", TTT.util.debounce(draw, 200));
    }

    if (stats.games.length) {
      const gamesBox = TTT.dom.collapse("🎯 Ses jeux", false, { sub: "les 8 plus joués" });
    main.appendChild(gamesBox.wrap);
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
      gamesBox.body.appendChild(gp);
    }

    const histBox = TTT.dom.collapse("📜 Historique (" + stats.matches + ")", false, { sub: "10 dernières par défaut" });
    main.appendChild(histBox.wrap);
    if (!stats.history.length) {
      histBox.body.appendChild(h("p", { class: "muted", text: "Aucune partie pour l'instant." }));
    } else {
      const t = h("table", null,
        h("tr", null, h("th", { text: "Date" }), h("th", { text: "Jeu" }), h("th", { class: "num", text: "Score" }), h("th", { text: "Rang" }), h("th", { class: "num", text: "Points" }))
      );
      const histRows = stats.history.map((hrow) =>
        h("tr", null,
          h("td", { text: fmtDate(hrow.match.date) }, " ", shareButton(s, hrow.match.id)),
          h("td", null, gameLink(s, hrow.match.gameId)),
          h("td", { class: "num", text: hrow.match.coopResult ? (hrow.match.coopResult === "win" ? "🏆" : "💀") + (hrow.match.teamScore != null ? " " + hrow.match.teamScore : "") : String(hrow.entry.score) }),
          h("td", null, rankBadge(hrow.entry.rank)),
          h("td", { class: "num", text: fmt1(hrow.entry.points) + (hrow.entry.isRecord ? " ★" : "") })
        ));
      histRows.slice(0, 10).forEach((r) => t.appendChild(r));
      histBox.body.appendChild(h("div", { class: "panel" }, t));
      if (histRows.length > 10) {
        const more = h("button", { class: "secondary", text: "📋 Tout voir (" + histRows.length + " parties)", onclick: function () { histRows.slice(10).forEach((r) => t.appendChild(r)); more.remove(); } });
        histBox.body.appendChild(more);
      }
    }
  });
})();
