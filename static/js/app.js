(function (root) {
  "use strict";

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
    // iOS en mode application installée ignore les telechargements blob : proposer la copie
    const standalone = (window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    const ua = window.navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document);
    if (standalone && isIOS) {
      shareDialog("Telechargement indisponible en mode application", text);
      return;
    }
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

  // Enveloppe chaque tableau dans un conteneur a defilement horizontal pour que
  // les donnees restent dans le cadre au lieu d elargir la page entiere
  function wrapTables() {
    document.querySelectorAll("table").forEach(function (tbl) {
      var p = tbl.parentElement;
      if (p && p.classList && p.classList.contains("table-scroll")) return;
      var wrap = h("div", { class: "table-scroll" });
      p.insertBefore(wrap, tbl);
      wrap.appendChild(tbl);
    });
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
      h("a", { href: "tournament.html", "data-nav": "tournament", text: "🏆 Tournoi" }),
      h("a", { href: "new-match.html", class: "cta", "data-nav": "new", text: "+ Nouvelle partie" }),
      h("a", { href: "settings.html", "data-nav": "settings", text: "⚙ Paramètres" })
    );
    // v1.3.1 : badge « nouvelles parties recues » sur Parametres (memoire locale)
    try {
      if (root.TTT.sync && root.TTT.sync.configured() && root.TTT.sync.newMatchesCount() > 0) {
        const link = nav.querySelector('a[data-nav="settings"]');
        if (link) link.appendChild(h("span", { class: "chip", style: "margin-left:6px", text: "🔴 " + root.TTT.sync.newMatchesCount() + " nouvelle(s)" }));
      }
    } catch (e) {}
    const flash = h("div", { id: "flash" });
    const main = h("main", { id: "app" });
    rootEl.appendChild(nav);
    rootEl.appendChild(flash);
    rootEl.appendChild(main);
    initNav(page);
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    render(main);
    wrapTables();
    try {
      new MutationObserver(function () { wrapTables(); }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    checkUpdate();
    // v1.2.1 : plus de lecture automatique en ligne a l'ouverture/navigation.
    // La reception se fait uniquement via le bouton « Synchroniser maintenant »
    // (Parametres > Groupe) ; l'envoi des parties ajoutees reste automatique.
  }

  const APP_VERSION = "1.5.3";
  function checkUpdate() {
    if (!navigator.onLine) return;
    fetch("version.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(async function (data) {
        if (data && data.version && data.version !== APP_VERSION) {
          // Ne proposer la mise a jour QUE si le nouveau code est reellement disponible
          // (le CDN de GitHub Pages peut garder l'ancien code jusqu'a 10 minutes)
          try {
            const r = await fetch("js/app.js?t=" + Date.now(), { cache: "no-store" });
            const txt = await r.text();
            const m = txt.match(/APP_VERSION\s*=\s*"([^"]+)"/);
            if (!m || m[1] !== data.version) {
              // Pas encore propage : reessayer dans 2 minutes
              setTimeout(checkUpdate, 120000);
              return;
            }
          } catch (e) { setTimeout(checkUpdate, 120000); return; }
          const b = h("div", { style: "position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:999;background:#3d8b5f;color:#fff;padding:8px 12px;border-radius:20px;font-size:13px;display:flex;gap:8px;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.25)" },
            "Nouvelle version (" + data.version + ")",
            h("button", { text: "Mettre à jour", onclick: async function () {
                var refreshing = false;
                try {
                  if ("serviceWorker" in navigator) {
                    navigator.serviceWorker.addEventListener("controllerchange", function () {
                      if (refreshing) return; refreshing = true; location.reload();
                    });
                    var reg = await navigator.serviceWorker.getRegistration();
                    if (reg) {
                      await reg.update();
                      if (reg.waiting) { reg.waiting.postMessage({ type: "SKIP_WAITING" }); return; }
                      if (reg.installing) { reg.installing.postMessage({ type: "SKIP_WAITING" }); return; }
                    }
                  }
                } catch (e) {}
                location.reload();
              },
              style: "border:none;background:#fff;color:#2c3e50;border-radius:12px;padding:4px 10px;font-weight:bold;cursor:pointer" }));
          document.body.appendChild(b);
        }
      })
      .catch(function () {});
  }

  // v1.4.0 : section repliable (accordéon) — titre cliquable ▸/▾, contenu dépliable
  function collapse(title, open, opts) {
    opts = opts || {};
    const body = h("div", { style: open ? "" : "display:none" });
    const arrow = h("span", { text: open ? "▾" : "▸", style: "display:inline-block;width:20px" });
    const head = h("h2", { style: "cursor:pointer;user-select:none" }, arrow, title,
      opts.sub ? h("span", { class: "muted small", style: "margin-left:8px;font-weight:normal", text: opts.sub }) : null);
    const wrap = h("div", null, head, body);
    let onOpenDone = false;
    head.addEventListener("click", function () {
      const isOpen = body.style.display !== "none";
      body.style.display = isOpen ? "none" : "";
      arrow.textContent = isOpen ? "▸" : "▾";
      if (!isOpen && !onOpenDone && typeof opts.onOpen === "function") { onOpenDone = true; opts.onOpen(body); }
    });
    return { wrap: wrap, body: body, head: head };
  }

  // Replie un panneau existant : son premier h2 devient un titre cliquable qui
  // montre/cache le reste du panneau. Silencieux si structure inattendue.
  function foldPanel(panel, open) {
    try {
      const head = panel.firstElementChild || panel.firstChild;
      const tag = head && (head.tagName || head.tag || "");
      if (!head || String(tag).toUpperCase() !== "H2") return panel;
      const kids = Array.prototype.slice.call(panel.children, 1);
      if (!kids.length) return panel;
      const arrow = h("span", { text: "▾", style: "display:inline-block;width:20px" });
      try { head.insertBefore(arrow, head.firstChild); } catch (e) {}
      head.style.cursor = "pointer";
      head.style.userSelect = "none";
      function setOpen(isOpen) {
        kids.forEach(function (k) {
          if (isOpen) {
            k.style.display = k._tttPrevDisplay || "";
          } else {
            k._tttPrevDisplay = k.style.display || "";
            k.style.display = "none";
          }
        });
        arrow.textContent = isOpen ? "▾" : "▸";
      }
      head.addEventListener("click", function () { setOpen(kids[0].style.display === "none"); });
      setOpen(!!open);
    } catch (e) {}
    return panel;
  }

  root.TTT = root.TTT || {};
  root.TTT.APP_VERSION = APP_VERSION;
  root.TTT.dom = { h, clear, fmtDate, fmt1, fmtPct, rankBadge, playerDot, playerLink, gameLink, download, fmtEntryResult, shareDialog, shareButton, autocomplete, filterItems, normText, collapse, foldPanel };
  let deferredInstall = null;
  root.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; });

  root.TTT.util = { daysAgoFilter, initNav, state, boot, sha256Hex, debounce,
    canInstall: function () { return !!deferredInstall; },
    installApp: async function () {
      if (!deferredInstall) return false;
      const p = deferredInstall;
      deferredInstall = null;
      await p.prompt();
      const choice = await p.userChoice;
      return choice && choice.outcome === "accepted";
    } };
})(typeof window !== "undefined" ? window : globalThis);
