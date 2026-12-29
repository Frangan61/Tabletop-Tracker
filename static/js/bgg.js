(function (root) {
  "use strict";

  // Appel direct a l'API XML de BoardGameGeek depuis le navigateur,
  // avec le proxy du serveur local (/api/bgg/...) en solution de secours.

  const BGG = "https://boardgamegeek.com/xmlapi2";
  // v1.2.2 : relais Cloudflare Worker optionnel (voir WORKER_SETUP.md). Le relais
  // ajoute le token BGG cote serveur et autorise les appels depuis le navigateur.
  // v1.2.6 : URL lue AU MOMENT de la requete (pas au chargement), car ce fichier
  // peut se charger avant firebase-config.js qui definit TTT_BGG_PROXY_URL.
  function proxyUrl() { return String(root.TTT_BGG_PROXY_URL || "").replace(/\/+$/, ""); }
  async function bggGet(path, params, attempts) {
    const qs = new URLSearchParams(params).toString();
    const P = proxyUrl();
    const url = P ? P + "/" + path + "?" + qs : BGG + "/" + path + "?" + qs;
    return await bggFetch(url, attempts);
  }

  async function tryProxy(path, params) {
    const r = await fetch("/api/bgg/" + path + "?" + new URLSearchParams(params));
    if (!r.ok) throw new Error("proxy " + r.status);
    return r.json();
  }

  async function bggFetch(url, attempts) {
    for (let i = 0; i < attempts; i++) {
      const r = await fetch(url);
      if (r.status === 202 || r.status === 429) { await new Promise(function (res) { setTimeout(res, r.status === 202 ? 2500 : 1500); }); continue; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return new DOMParser().parseFromString(await r.text(), "application/xml");
    }
    throw new Error("file d'attente BGG saturee");
  }

  async function searchDirect(query, exact, expansion) {
    // v1.2.8 : exact=true ajoute le parametre exact=1 de BGG (nom complet uniquement)
    // v1.2.9 : expansion=true recherche uniquement les extensions (type boardgameexpansion)
    const params = { query: query, type: expansion ? "boardgameexpansion" : "boardgame" };
    if (exact) params.exact = "1";
    // v1.5.5 : 3 tentatives (au lieu de 2) : BGG met souvent les requêtes
    // successives « en file d'attente » (HTTP 202) quand on importe une liste.
    const xml = await bggGet("search", params, 3);
    return Array.prototype.slice.call(xml.querySelectorAll("item"), 0, 30).map(function (it) {
      const n = it.querySelector("name");
      const y = it.querySelector("yearpublished");
      return {
        id: it.getAttribute("id"),
        name: (n && n.getAttribute("value")) || "Sans nom",
        year: (y && y.getAttribute("value")) || null
      };
    });
  }

  async function thingDirect(id) {
    const xml = await bggGet("thing", { id: id, stats: 1 }, 4);
    const item = xml.querySelector("item");
    if (!item) throw new Error("reponse BGG inattendue");
    let primary = null;
    const names = item.querySelectorAll("name");
    for (let i = 0; i < names.length; i++) if (names[i].getAttribute("type") === "primary") primary = names[i];
    const w = item.querySelector("statistics ratings averageweight");
    let weight = null;
    if (w) { const v = parseFloat(w.getAttribute("value")); if (!isNaN(v)) weight = Math.round(v * 100) / 100; }
    let best = null;
    const polls = item.querySelectorAll("poll");
    for (let i = 0; i < polls.length; i++) {
      if (polls[i].getAttribute("name") !== "suggested_numplayers") continue;
      const bests = [];
      const results = polls[i].querySelectorAll("results result");
      for (let j = 0; j < results.length; j++) {
        if (results[j].getAttribute("value") === "Best") {
          const np = results[j].parentNode.getAttribute("numplayers");
          const num = parseInt(np, 10);
          if (!isNaN(num)) bests.push(num);
        }
      }
      if (bests.length) best = Math.max.apply(null, bests);
    }
    // v1.2.10 : extensions du jeu (links type boardgameexpansion dans la fiche BGG)
    const exps = [];
    const links = item.querySelectorAll("link");
    for (let i = 0; i < links.length; i++) {
      if (links[i].getAttribute("type") === "boardgameexpansion") {
        exps.push({ id: links[i].getAttribute("id"), name: links[i].getAttribute("value") || "Sans nom" });
      }
    }
    const text = function (sel) { const el = item.querySelector(sel); return el ? (el.textContent || "").trim() || null : null; };
    // v1.2.7 : annee/joueurs/duree sont des attributs value= dans le XML BGG, pas du texte
    const val = function (sel) { const el = item.querySelector(sel); if (!el) return null; return el.getAttribute("value") || (el.textContent || "").trim() || null; };
    const vals = function (sel) {
      const els = item.querySelectorAll(sel); const out = [];
      for (let i = 0; i < els.length; i++) { const v = els[i].getAttribute("value"); if (v) out.push(v); }
      return out;
    };
    return {
      id: item.getAttribute("id"),
      expansions: exps,
      name: primary ? primary.getAttribute("value") : ((names[0] && names[0].getAttribute("value")) || "Sans nom"),
      year: val("yearpublished"),
      complexity: weight,
      minPlayers: val("minplayers"),
      maxPlayers: val("maxplayers"),
      bestPlayers: best,
      playingtime: val("playingtime"),
      minplaytime: val("minplaytime"),
      maxplaytime: val("maxplaytime"),
      categories: vals("boardgamecategory"),
      mechanics: vals("boardgamemechanic"),
      image: text("image"),
      thumbnail: text("thumbnail")
    };
  }

  // v1.2.8 : en recherche large, remonte en tete de liste les jeux dont le nom
  // COMMENCE par le texte recherche (ex : "Sea" -> Sea Salt & Paper avant les autres).
  function sortByStart(items, query) {
    const q = String(query || "").toLowerCase();
    return items.slice().sort(function (a, b) {
      const as = String(a.name || "").toLowerCase().indexOf(q) === 0 ? 0 : 1;
      const bs = String(b.name || "").toLowerCase().indexOf(q) === 0 ? 0 : 1;
      return as - bs;
    });
  }
  async function search(query, exact, expansion) {
    try {
      const items = await searchDirect(query, exact, expansion);
      return exact ? items : sortByStart(items, query);
    }
    catch (e) { try { return await tryProxy("search", { q: query }); } catch (e2) { throw new Error("Recherche BGG indisponible (" + e.message + ")"); } }
  }

  async function thing(id) {
    try { return await thingDirect(id); }
    catch (e) { try { return await tryProxy("thing", { id: id }); } catch (e2) { throw new Error("Fiche BGG indisponible (" + e.message + ")"); } }
  }

  // v1.5.6 : fiches BGG multiples en une requete (ids separes par des virgules),
  // avec la liste des createurs (boardgagedesigner). Sert a desambiguiser
  // une recherche par le nom de l'auteur (« Jeu | Auteur »).
  async function thingsDirect(ids) {
    const xml = await bggGet("thing", { id: ids.join(",") }, 3);
    const out = [];
    const items = xml.querySelectorAll("item");
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const ds = [];
      const links = it.querySelectorAll("link");
      for (let j = 0; j < links.length; j++) {
        if (links[j].getAttribute("type") === "boardgamedesigner") ds.push(links[j].getAttribute("value"));
      }
      const n = it.querySelector("name");
      const y = it.querySelector("yearpublished");
      const tn = it.querySelector("thumbnail");
      out.push({
        id: it.getAttribute("id"),
        name: (n && n.getAttribute("value")) || "Sans nom",
        year: (y && y.getAttribute("value")) || null,
        designers: ds,
        thumbnail: tn ? (tn.textContent || "").trim() || null : null
      });
    }
    return out;
  }
  async function things(ids) {
    try { return await thingsDirect(ids); }
    catch (e) { throw new Error("Fiches BGG indisponibles (" + e.message + ")"); }
  }

  root.TTT = root.TTT || {};
  root.TTT.bgg = { search, thing, things };
})(typeof window !== "undefined" ? window : globalThis);
