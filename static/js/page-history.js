(function () {
  "use strict";
  const { h, clear, fmtDate, fmt1, rankBadge, playerLink, gameLink, shareButton, deleteMatchButton, fmtEntryResult, playerPicker, itemPicker } = TTT.dom;
  const { state, boot } = TTT.util;

  const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  boot("history", function (main) {
    const s = state();
    const selPlayers = new Set();
    const selGames = new Set();
    let selectedDate = null;
    const now = new Date();
    let calY = now.getFullYear();
    let calM = now.getMonth();
    const todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

    main.appendChild(h("h2", { text: "🗓️ Historique" }));

    // --- filtres : joueurs (picker) + jeux (picker) ; aucun choix = toutes les parties ---
    const gameItems = s.games.slice().sort((a, b) => a.name.localeCompare(b.name)).map((g) => ({ label: g.name, value: g.id }));
    main.appendChild(h("div", { class: "toolbar" },
      h("span", { class: "muted", text: "Joueurs :" }),
      playerPicker(s, selPlayers, rerender, "Rechercher un joueur…"),
      h("span", { class: "muted", text: "Jeux :" }),
      itemPicker(gameItems, selGames, rerender, "Rechercher un jeu…"),
      h("button", { class: "secondary", text: "✕ tout", onclick: () => { selPlayers.clear(); selGames.clear(); selectedDate = null; rerender(); } })
    ));

    const calPanel = h("div", { class: "panel cal-panel" });
    main.appendChild(calPanel);
    const listWrap = h("div");
    main.appendChild(listWrap);

    function filters() { return { playerIds: [...selPlayers], gameIds: [...selGames] }; }
    function rerender() { renderCal(); renderList(); }

    function renderCal() {
      clear(calPanel);
      const days = TTT.stats.daysMatching(s, filters());
      calPanel.appendChild(h("div", { class: "cal-head" },
        h("button", { class: "secondary", text: "◀", title: "Mois précédent", onclick: () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCal(); } }),
        h("span", { class: "cal-title", text: MONTHS[calM] + " " + calY }),
        h("button", { class: "secondary", text: "▶", title: "Mois suivant", onclick: () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCal(); } })
      ));
      const grid = h("div", { class: "cal-grid" });
      ["L", "M", "M", "J", "V", "S", "D"].forEach((d) => grid.appendChild(h("div", { class: "cal-dow", text: d })));
      for (const week of TTT.stats.monthGrid(calY, calM)) {
        for (const d of week) {
          if (d === null) { grid.appendChild(h("div", { class: "cal-cell empty" })); continue; }
          const ds = calY + "-" + String(calM + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
          const has = days.has(ds);
          const attrs = {
            class: "cal-cell" + (has ? " has" : "") + (ds === todayStr ? " today" : "") + (selectedDate === ds ? " sel" : ""),
            text: String(d),
            title: has ? fmtDate(ds) + " — cliquer pour voir les parties" : fmtDate(ds),
          };
          if (has) attrs.onclick = () => { selectedDate = selectedDate === ds ? null : ds; renderCal(); renderList(); };
          grid.appendChild(h("div", attrs));
        }
      }
      calPanel.appendChild(grid);
      calPanel.appendChild(h("p", { class: "muted small", text: "Les jours allumés correspondent aux filtres (joueurs et/ou jeux). Clique pour voir les parties de ce jour." }));
    }

    // Dialog de partage de la journée : optionnellement filtrée par un joueur
    function shareDay(dayMatches) {
      const pids = new Set();
      dayMatches.forEach((m) => m.entries.forEach((e) => pids.add(e.playerId)));
      const items = [...pids].map((pid) => { const p = s.players.find((x) => x.id === pid); return { label: p ? p.name : "?", value: pid }; }).sort((a, b) => a.label.localeCompare(b.label));
      const sel = new Set();
      const ta = h("textarea", { readonly: true, style: "width:100%;min-height:110px" });
      const countEl = h("p", { class: "muted small" });
      function regen() {
        const ids = dayMatches.filter((m) => !sel.size || m.entries.some((e) => sel.has(e.playerId))).map((m) => m.id);
        try {
          ta.value = ids.length ? TTT.share.encodeMatches(s, ids) : "";
          const names = [...sel].map((pid) => { const p = s.players.find((x) => x.id === pid); return p ? p.name : "?"; }).join(", ");
          countEl.textContent = ids.length + " partie(s) partagée(s)" + (sel.size ? " — uniquement celles avec " + names : " — tous les joueurs de la journée");
        } catch (e) {
          ta.value = "";
          countEl.textContent = "Erreur : " + e.message;
        }
      }
      const overlay = h("div", { class: "overlay" },
        h("div", { class: "dialog panel" },
          h("h2", { style: "margin-top:0", text: "🔗 Partager la journée du " + fmtDate(selectedDate) }),
          h("p", { class: "muted small", text: "Code TTT2: multi-parties. Optionnel : choisis un joueur pour ne transférer que les parties où il est présent." }),
          itemPicker(items, sel, regen, "Filtrer par un joueur (optionnel)…"),
          countEl,
          ta,
          h("div", { class: "btn-row" },
            h("button", {
              text: "📋 Copier le code",
              onclick: async function () {
                try { await navigator.clipboard.writeText(ta.value); this.textContent = "✅ Copié !"; }
                catch (e) { ta.focus(); ta.select(); }
              },
            }),
            h("button", { class: "secondary", text: "Fermer", onclick: () => { if (overlay.remove) overlay.remove(); else if (overlay.parentNode) overlay.parentNode.removeChild(overlay); } })
          )
        )
      );
      document.body.appendChild(overlay);
      regen();
    }

    function renderList() {
      clear(listWrap);
      const rows = TTT.stats.matchesFiltered(s, filters());
      const dayRows = selectedDate ? rows.filter((m) => m.date === selectedDate) : rows;
      listWrap.appendChild(h("h2", { text: selectedDate ? "Parties du " + fmtDate(selectedDate) + " (" + dayRows.length + ")" : "Parties correspondantes (" + dayRows.length + ")" }));
      if (selectedDate && dayRows.length) {
        listWrap.appendChild(h("div", { class: "toolbar" },
          h("button", { text: "🔗 Partager cette journée (" + dayRows.length + " partie(s))", onclick: () => shareDay(dayRows) })
        ));
      }
      if (!dayRows.length) {
        listWrap.appendChild(h("p", { class: "muted", text: "Aucune partie ne correspond." }));
        return;
      }
      const t = h("table", null,
        h("tr", null, h("th", { text: "Date" }), h("th", { text: "Jeu" }), h("th", { text: "Résultats (rang · joueur · score · points)" }))
      );
      dayRows.forEach((m) => {
        const g = s.games.find((x) => x.id === m.gameId);
        const entries = m.entries.slice().sort((a, b) => a.rank - b.rank);
        t.appendChild(h("tr", null,
          h("td", { text: fmtDate(m.date), style: "white-space:nowrap" }, " ", shareButton(s, m.id), " ", deleteMatchButton(s, m.id)),
          h("td", null, gameLink(s, m.gameId)),
          h("td", null, entries.map((e) => {
            const p = s.players.find((x) => x.id === e.playerId);
            return h("div", { class: "small" }, rankBadge(e.rank), " ", h("b", { text: p ? p.name : "?" }), h("span", { class: "muted", text: " — " + fmtEntryResult(m, e) + " · " + fmt1(e.points) + " pts" + (e.isRecord ? " ★" : "") }));
          }))
        ));
      });
      listWrap.appendChild(h("div", { class: "panel" }, t));
    }

    rerender();
  });
})();
