(function (root) {
  "use strict";

  // Version de l'APK (à bumper à chaque build publié sur la branche apk/) + manifeste de mise à jour
  const APP_VERSION = "0.2.1";
  const CHANGELOG_SEEN_KEY = "ttt:changelogSeen";

  // entrées de patch notes à montrer : celles dont la version > seen (1ʳᵉ ouverture : la version courante)
  function changelogEntriesSince(entries, seen) {
    if (!seen) return (entries || []).slice(0, 1);
    return (entries || []).filter((e) => compareVersions(e.version, seen) > 0);
  }

  // dialog listant des entrées de patch notes (onClose optionnel, ex. marquer "vu")
  function changelogDialog(title, entries, onClose) {
    const overlay = h("div", { class: "overlay" },
      h("div", { class: "dialog panel", style: "max-width:520px;max-height:80vh;overflow-y:auto" },
        h("h2", { style: "margin-top:0", text: title }),
        (entries || []).map((e) => h("div", null,
          h("div", { class: "label", text: "v" + e.version + (e.date ? " — " + e.date : "") }),
          h("ul", { style: "margin:4px 0 12px;padding-left:18px" }, (e.items || []).map((it) => h("li", { text: it })))
        )),
        h("div", { class: "btn-row" },
          h("button", {
            text: "Fermer",
            onclick: () => {
              if (overlay.remove) overlay.remove(); else if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
              if (onClose) onClose();
            },
          })
        )
      )
    );
    document.body.appendChild(overlay);
    return overlay;
  }

  // Après une mise à jour de l'app : pop-up des nouveautés (une seule fois par version)
  function showChangelogIfUpdated() {
    let seen = null;
    try { seen = localStorage.getItem(CHANGELOG_SEEN_KEY); } catch (_) {}
    if (seen === APP_VERSION) return;
    const entries = root.TTT && root.TTT.CHANGELOG ? changelogEntriesSince(root.TTT.CHANGELOG, seen) : [];
    if (!entries.length) {
      try { localStorage.setItem(CHANGELOG_SEEN_KEY, APP_VERSION); } catch (_) {}
      return;
    }
    changelogDialog("🎉 Nouveaut" + (entries.length > 1 ? "és" : "é") + " — v" + APP_VERSION, entries, () => {
      try { localStorage.setItem(CHANGELOG_SEEN_KEY, APP_VERSION); } catch (_) {}
    });
  }
  const UPDATE_JSON_URL = "https://raw.githubusercontent.com/Frangan61/Tabletop-Tracker/apk/v0.1.0/apk/version.json";

  // compare "0.1.2" vs "0.1.10" -> 1 si a > b, -1 si a < b, 0 si égal
  function compareVersions(a, b) {
    const pa = String(a).split(".").map((x) => parseInt(x, 10) || 0);
    const pb = String(b).split(".").map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  // Dans l'APK uniquement : si une version plus récente existe, affiche une bannière
  // « Télécharger l'APK » (ouvert dans le navigateur système via @capacitor/browser).
  async function checkUpdate(nav) {
    if (!root.Capacitor || !root.Capacitor.Plugins || !root.Capacitor.Plugins.Browser) return; // PWA/navigateur : rien
    try {
      const r = await fetch(UPDATE_JSON_URL, { cache: "no-store" });
      if (!r.ok) return;
      const data = await r.json();
      if (!data || !data.version || !data.apk) return;
      if (compareVersions(data.version, APP_VERSION) <= 0) return;
      const bar = h("div", {
        style: "background:#123a5e;color:#cfe8ff;padding:8px 12px;font-size:13px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap",
      },
        h("span", { text: "⬇️ Mise à jour v" + data.version + " disponible" + (data.notes ? " — " + data.notes : "") + ". L'installation conserve tes données." }),
        h("button", {
          class: "secondary", text: "⬇️ Installer la mise à jour",
          onclick: async function () {
            this.disabled = true;
            this.textContent = "Téléchargement…";
            const plugins = (root.Capacitor && root.Capacitor.Plugins) || {};
            try {
              if (plugins.AppUpdate) {
                // plugin natif : télécharge l'APK dans l'app et ouvre l'installateur système directement
                await plugins.AppUpdate.downloadAndInstall({ url: data.apk });
                this.textContent = "Installation lancée ✔";
              } else if (plugins.Browser) {
                plugins.Browser.open({ url: data.apk }); // repli : navigateur
              }
            } catch (e) {
              this.disabled = false;
              this.textContent = "⬇️ Installer la mise à jour";
              alert("Téléchargement in-app bloqué (" + (e && e.message ? e.message : e) + ").\nAutorise « Installer des applications inconnues » pour TableTop Tracker (Réglages Android → Accès spéciaux), puis réessaie. Sinon, le téléchargement va s'ouvrir dans Chrome.");
              try { if (plugins.Browser) plugins.Browser.open({ url: data.apk }); } catch (_) {}
            }
          }
        })
      );
      nav.parentNode.insertBefore(bar, nav);
    } catch (_) { /* hors ligne : on ignore silencieusement */ }
  }

  // Enveloppe chaque <table> dans un <div class="table-wrap"> (overflow-x:auto) :
  // sur petit écran / APK, les tableaux larges scrollent horizontalement AU LIEU de déborder.
  // MutationObserver pour attraper aussi les tableaux re-rendus dynamiquement (filtres…).
  function wrapTables(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const wrap = (t) => {
      if (t.tagName === "TABLE" && t.parentElement && !String(t.parentElement.className || "").split(/\s+/).includes("table-wrap")) {
        const w = h("div", { class: "table-wrap" });
        t.parentElement.insertBefore(w, t);
        w.appendChild(t);
      }
    };
    rootEl.querySelectorAll("table").forEach(wrap);
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver((muts) => {
        for (const m of muts) {
          for (const n of m.addedNodes) {
            if (!n || n.nodeType !== 1) continue;
            if (n.tagName === "TABLE") wrap(n);
            else if (typeof n.querySelectorAll === "function") n.querySelectorAll("table").forEach(wrap);
          }
        }
      }).observe(rootEl, { childList: true, subtree: true });
    }
  }

  // suggestions génériques {label, value, sub?} pour un champ de recherche (insensible casse/accents)
  // ceux qui COMMENCENT par la requête arrivent d'abord, puis ceux qui la contiennent
  function itemSuggestions(items, query, opts) {
    opts = opts || {};
    const exclude = opts.excludeIds || [];
    const only = opts.onlyIds || null;
    const q = normText(query || "");
    return items
      .filter((it) => !exclude.includes(it.value) && (!only || only.includes(it.value)))
      .map((it) => {
        const n = normText(it.label);
        const rank = !q ? 0 : n.startsWith(q) ? 0 : n.includes(q) ? 1 : -1;
        return { label: it.label, value: it.value, sub: it.sub || (opts.sub ? opts.sub(it.value) : null), _rank: rank };
      })
      .filter((it) => it._rank >= 0)
      .sort((a, b) => a._rank - b._rank)
      .map((it) => ({ label: it.label, value: it.value, sub: it.sub }))
      .slice(0, 12);
  }

  function playerSuggestions(state, query, opts) {
    return itemSuggestions(state.players.map((p) => ({ label: p.name, value: p.id })), query, opts);
  }

  // Champ de recherche + chips des éléments sélectionnés (✕ pour retirer).
  // Évite d'afficher une longue liste : on tape, ça filtre.
  function itemPicker(items, selected, onChange, placeholder, opts) {
    opts = opts || {};
    const wrap = h("div", { class: "picker" });
    const chips = h("div", { class: "tag-cloud" });
    const input = h("input", { type: "text", class: "picker-input", placeholder: placeholder || "🔍 Rechercher…" });
    const labelOf = (v) => { const it = items.find((x) => x.value === v); return it ? it.label : "?"; };
    function renderChips() {
      clear(chips);
      for (const v of selected) {
        chips.appendChild(h("span", {
          class: "chip on", text: labelOf(v) + " ✕", title: "Retirer",
          onclick: () => { selected.delete(v); renderChips(); onChange(); },
        }));
      }
    }
    autocomplete(input,
      () => itemSuggestions(items, input.value, { excludeIds: [...selected], onlyIds: opts.onlyIds, sub: opts.sub }),
      (it) => {
        if (!items.some((x) => x.value === it.value)) return; // ignore le texte libre
        selected.add(it.value);
        input.value = "";
        renderChips();
        onChange();
      }
    );
    wrap.appendChild(chips);
    wrap.appendChild(input);
    renderChips();
    return wrap;
  }

  function playerPicker(state, selected, onChange, placeholder, opts) {
    return itemPicker(state.players.map((p) => ({ label: p.name, value: p.id })), selected, onChange, placeholder, opts);
  }

  function h(tag, attrs) {
    const el = document.createElement(tag);
    attrs = attrs || {};
    for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (let i = 2; i < arguments.length; i++) {
      let c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c = c.flat(Infinity); // autorise h("ul", null, items.map(...))
      if (Array.isArray(c)) {
        for (const cc of c) {
          if (cc == null || cc === false) continue;
          el.appendChild(typeof cc === "string" ? document.createTextNode(cc) : cc);
        }
        continue;
      }
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function fmtDate(iso) {
    if (!iso) return "";
    const p = iso.slice(0, 10).split("-");
    if (p.length !== 3) return iso;
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  function fmt1(n) {
    return String(Math.round((n || 0) * 10) / 10);
  }

  function fmtPct(x) {
    return Math.round((x || 0) * 100) + " %";
  }

  function fmtEntryResult(m, e) {
    if (m && m.coopResult) {
      return (m.coopResult === "win" ? "🏆 victoire" : "💀 défaite") + (m.teamScore != null ? " · score équipe " + m.teamScore : "");
    }
    return "score " + (e ? e.score : "?");
  }

  function rankBadge(rank) {
    const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
    return h("span", { class: "rank r" + rank, text: (medals[rank] || "") + " " + rank + (rank === 1 ? "er" : "e") });
  }

  function playerDot(p) {
    return h("span", { class: "dot", style: "background:" + (p.color || "#888") });
  }

  function playerLink(state, playerId) {
    const p = state.players.find((x) => x.id === playerId);
    if (!p) return h("span", { text: "?" });
    const a = h("a", { href: "player.html?id=" + encodeURIComponent(p.id), class: "player-link" }, playerDot(p), " " + p.name);
    return a;
  }

  function gameLink(state, gameId) {
    const g = state.games.find((x) => x.id === gameId);
    if (!g) return h("span", { text: "jeu supprimé" });
    return h("a", { href: "game.html?id=" + encodeURIComponent(g.id), text: g.name });
  }

  function daysAgoFilter(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    const cutoff = d.toISOString().slice(0, 10);
    return (m) => m.date >= cutoff;
  }

  function initNav(page) {
    document.querySelectorAll(".topnav a[data-nav]").forEach((a) => {
      if (a.dataset.nav === page) a.classList.add("active");
    });
    const params = new URLSearchParams(location.search);
    const msg = params.get("msg");
    if (msg) {
      const f = document.getElementById("flash");
      if (f) {
        f.textContent = msg;
        f.classList.add("show");
        setTimeout(() => f.classList.remove("show"), 4000);
      }
    }
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 100);
  }

  function state() {
    return root.TTT.store.load();
  }

  function shareDialog(title, text) {
    const ta = h("textarea", { readonly: true, style: "width:100%;min-height:110px" });
    ta.value = text;
    const overlay = h("div", { class: "overlay" },
      h("div", { class: "dialog panel" },
        h("h2", { style: "margin-top:0", text: title }),
        ta,
        h("div", { class: "btn-row" },
          h("button", {
            text: "📋 Copier",
            onclick: async function () {
              try { await navigator.clipboard.writeText(text); this.textContent = "✅ Copié !"; }
              catch (e) { ta.focus(); ta.select(); }
            }
          }),
          h("button", { class: "secondary", text: "Fermer", onclick: function () { overlay.remove(); } })
        )
      )
    );
    document.body.appendChild(overlay);
    ta.focus();
    ta.select();
  }

  function shareButton(state, matchId) {
    return h("button", {
      class: "secondary", text: "🔗 Partager", title: "Générer un code à envoyer à un ami",
      onclick: function () {
        try {
          shareDialog("Code de la partie — copie-le et envoie-le", TTT.share.encodeMatch(state, matchId));
        } catch (e) { alert(e.message); }
      }
    });
  }

  function deleteMatchButton(state, matchId, after) {
    return h("button", {
      class: "danger", text: "🗑️", title: "Supprimer cette partie (ex : scores saisis par erreur)",
      onclick: function () {
        if (!confirm("Supprimer définitivement cette partie ?")) return;
        try {
          TTT.store.deleteMatch(state, matchId);
          if (typeof after === "function") after(); else location.reload();
        } catch (e) { alert(e.message); }
      }
    });
  }

  function normText(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  // Filtre "contient" insensible à la casse/accents : "c" -> tous les jeux avec un c, "cat" -> "catan"
  function filterItems(items, q) {
    const nq = normText(q).trim();
    if (!nq) return items.slice();
    return items.filter((it) => normText(it.label).includes(nq));
  }

  // Champ texte avec liste déroulante filtrée au fur et à mesure.
  // getItems() -> [{label, value, sub}] ; onPick(item) au clic ou Entrée.
  function autocomplete(input, getItems, onPick) {
    let box = null;
    function close() {
      if (box) { box.remove(); box = null; }
    }
    function render() {
      close();
      const items = filterItems(getItems(), input.value).slice(0, 12);
      if (!input.value.trim() || !items.length) return;
      box = h("div", { class: "ac-list" },
        items.map((it) =>
          h("div", {
            class: "ac-item",
            text: it.label + (it.sub ? "  ·  " + it.sub : ""),
            onclick: () => { input.value = it.label; onPick(it); close(); },
          })
        )
      );
      (input.parentNode || document.body).appendChild(box);
    }
    input.addEventListener("input", render);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const items = filterItems(getItems(), input.value);
        const pick = items[0] || (input.value.trim() ? { label: input.value.trim(), value: input.value.trim() } : null);
        if (pick) { input.value = pick.label; onPick(pick); close(); e.preventDefault(); }
      } else if (e.key === "Escape") close();
    });
    input.addEventListener("blur", () => setTimeout(close, 150));
    return { close };
  }

  function debounce(fn, ms) {
    let t = null;
    return function () {
      clearTimeout(t);
      t = setTimeout(fn, ms || 150);
    };
  }

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function boot(page, render) {
    // Bannière visible si une erreur JS plante une page (utile sur mobile)
    window.addEventListener("error", (e) => {
      try {
        const b = h("div", {
          style: "position:fixed;top:0;left:0;right:0;background:#7a1020;color:#ffd7dc;padding:8px 12px;font:12px monospace;z-index:999;white-space:pre-wrap",
          text: "Erreur JS : " + (e.message || e.type) + " @ " + (e.filename || "").split("/").pop() + ":" + (e.lineno || "?"),
        });
        document.body.appendChild(b);
      } catch (_) {}
    });

    const rootEl = document.getElementById("root");
    const nav = h("nav", { class: "topnav" },
      h("a", { class: "brand", href: "index.html", text: "🎲 TableTop Tracker" }),
      h("a", { href: "index.html", "data-nav": "index", text: "Classement" }),
      h("a", { href: "players.html", "data-nav": "players", text: "Joueurs" }),
      h("a", { href: "games.html", "data-nav": "games", text: "Jeux" }),
      h("a", { href: "finder.html", "data-nav": "finder", text: "🎯 Trouver un jeu" }),
      h("a", { href: "history.html", "data-nav": "history", text: "🗓️ Historique" }),
      h("a", { href: "tournament.html", "data-nav": "tournament", text: "🏆 Tournoi" }),
      h("a", { href: "new-match.html", class: "cta", "data-nav": "new", text: "+ Nouvelle partie" }),
      h("a", { href: "settings.html", "data-nav": "settings", text: "⚙ Paramètres" })
    );
    const flash = h("div", { id: "flash" });
    const main = h("main", { id: "app" });
    rootEl.appendChild(nav);
    rootEl.appendChild(flash);
    rootEl.appendChild(main);
    initNav(page);
    wrapTables(main);
    checkUpdate(nav);
    showChangelogIfUpdated();
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    // Liens externes (target=_blank, ex. « Voir sur BGG ») : dans l'APK Capacitor,
    // les ouvrir dans le navigateur système via le plugin @capacitor/browser.
    if (typeof document.addEventListener === "function") {
      document.addEventListener("click", (e) => {
        const a = e.target && e.target.closest ? e.target.closest('a[target="_blank"]') : null;
        if (a && root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Browser) {
          e.preventDefault();
          root.Capacitor.Plugins.Browser.open({ url: a.href });
        }
      });
    }
    render(main);
  }

  root.TTT = root.TTT || {};
  root.TTT.dom = { h, clear, fmtDate, fmt1, fmtPct, rankBadge, playerDot, playerLink, gameLink, download, fmtEntryResult, shareDialog, shareButton, deleteMatchButton, autocomplete, filterItems, normText, playerPicker, itemPicker, changelogDialog };
  root.TTT.util = { daysAgoFilter, initNav, state, boot, sha256Hex, debounce, compareVersions, APP_VERSION, checkUpdate, wrapTables, playerSuggestions, itemSuggestions, changelogEntriesSince, showChangelogIfUpdated };
})(typeof window !== "undefined" ? window : globalThis);
