(function () {
  "use strict";
  const { h, clear, fmt1, fmtPct, playerDot } = TTT.dom;
  const { state, boot } = TTT.util;

  boot("players", function (main) {
    main.appendChild(h("h1", { text: "Joueurs" }));

    const s = state();
    const form = h("div", { class: "panel" },
      h("h2", { style: "margin-top:0", text: "Ajouter un joueur" }),
      h("div", { class: "form-row" },
        h("div", null, h("label", { for: "pname", text: "Nom" }), h("input", { id: "pname", type: "text", placeholder: "Ex : Alice", autocomplete: "off" })),
        h("div", null, h("label", { for: "pcolor", text: "Couleur" }), h("input", { id: "pcolor", type: "color", value: "#4363d8" })),
        h("div", null, h("button", {
          text: "Ajouter",
          onclick: function () {
            const name = main.querySelector("#pname").value.trim();
            if (!name) return;
            const st = state();
            const p = TTT.store.addPlayer(st, name);
            st.players.find((x) => x.id === p.id).color = main.querySelector("#pcolor").value;
            TTT.store.save(st);
            location.href = "player.html?id=" + encodeURIComponent(p.id) + "&msg=" + encodeURIComponent("Joueur « " + name + " » créé.");
          }
        }))
      )
    );
    main.appendChild(form);

    const panel = h("div", { class: "panel" });
    main.appendChild(panel);

    function renderList() {
      clear(panel);
      const st = state();
      if (!st.players.length) {
        panel.appendChild(h("p", { class: "muted", text: "Aucun joueur pour l'instant." }));
        return;
      }
      const board = TTT.scoring.leaderboard(st);
      const eloMap = {};
      TTT.stats.eloBoard(st).forEach(function (r) { eloMap[r.playerId] = r; });
      const table = h("table", null,
        h("tr", null, h("th", { text: "Joueur" }), h("th", { class: "num", text: "Points" }), h("th", { class: "num", text: "ELO" }), h("th", { class: "num", text: "Parties" }), h("th", { class: "num", text: "Victoires" }), h("th", { class: "num", text: "%" }), h("th", { text: "" }))
      );
      st.players.forEach((p) => {
        const r = board.find((x) => x.playerId === p.id) || { points: 0, matches: 0, wins: 0, winRate: 0 };
        table.appendChild(h("tr", null,
          h("td", null, h("a", { class: "player-link", href: "player.html?id=" + encodeURIComponent(p.id) }, playerDot(p), " " + p.name)),
          h("td", { class: "num", text: fmt1(r.points) }),
          h("td", { class: "num", text: eloMap[p.id] ? String(eloMap[p.id].elo) : "—" }),
          h("td", { class: "num", text: String(r.matches) }),
          h("td", { class: "num", text: String(r.wins) }),
          h("td", { class: "num", text: r.matches ? fmtPct(r.winRate) : "—" }),
          h("td", null, h("button", {
            class: "secondary", text: "Supprimer",
            onclick: function () {
              if (!confirm("Supprimer « " + p.name + " » ?")) return;
              try {
                TTT.store.deletePlayer(state(), p.id);
                renderList();
              } catch (e) {
                alert(e.message);
              }
            }
          }))
        ));
      });
      panel.appendChild(table);

      // v1.3.3 : graphe ELO en barres (niveau type échecs, coop et duo exclues)
      if (st.players.length >= 2) {
        const items = st.players.map(function (p) {
          return { label: p.name, value: eloMap[p.id] ? eloMap[p.id].elo : 1000, color: p.color || "#4363d8" };
        }).sort(function (a, b) { return b.value - a.value; });
        panel.appendChild(h("h2", { style: "margin-top:22px", text: "📊 ELO des joueurs" }));
        panel.appendChild(h("p", { class: "muted small", text: "Niveau type échecs (départ à 1000), mis à jour à chaque partie compétitive — coop et duo exclues." }));
        const canvas = h("canvas", { class: "chart" });
        panel.appendChild(canvas);
        const draw = function () { TTT.charts.drawBarChart(canvas, items); };
        requestAnimationFrame(draw);
        window.addEventListener("resize", TTT.util.debounce(draw, 200));
      }
    }
    renderList();
  });
})();
