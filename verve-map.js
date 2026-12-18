/* Verve · Mappa interattiva (Leaflet + cinema d'Italia + Overpass + OSRM). */
(function () {
  "use strict";

  var map = null;
  var userMarker = null;
  var userCircle = null;
  var userLoc = null;          // Posizione GPS reale (pallino stile Google Maps)
  var searchLoc = null;        // Centro cercato (città / via)
  var cinemas = [];            // Tutti i cinema d'Italia (da window.cinemasData)
  var cinemasLoaded = false;
  var cinemasLoading = false;
  var cinemasError = false;
  var foodVenues = [];         // Ristoranti e fast food vicini (Overpass)
  var foodKey = "";
  var foodLoading = false;
  var foodError = false;
  var foodRequestId = 0;
  var radius = 10000;
  var cinemaRadius = 40000;
  var activeCinemaRadius = 40000;
  var activeCinemaTotal = 0;
  var cinemaRadiusApplied = false;
  var visibleTotal = 0;
  var userAccuracy = null;
  var geoFailed = false;
  var geoDenied = false;
  var MAX_CINEMA_PINS = 35;
  var MAX_CINEMA_DOTS = 60;
  var MAX_FOOD_MARKERS = 120;
  var catFilter = "cinema";    // cinema | restaurant
  var loadingCount = 0;
  var markerCache = {};
  var dotCache = {};
  var canvasRenderer = null;
  var visibleVenues = [];
  var currentSuggestions = [];
  var cinemaIndex = [];
  var cityIndex = [];
  var geocodeCache = {};
  var suggestSeq = 0;
  var suggestTimer = null;
  var searchSeq = 0;
  var selectedVenueId = null;
  var selectedVenue = null;
  var routeCache = new Map();
  var routeLayers = [];
  var routeSeq = 0;
  var routeActive = false;
  var lastRoutePoints = null;
  var lastRouteRes = null;
  var lastRouteFallback = false;
  var statusCache = {};
  var leafletLoading = false;
  var locating = false;
  var locatingCbs = [];
  var moveTimer = null;
  var cinemaIcon = null;
  var foodIcon = null;
  var cinemasSubscribed = false;
  var pendingExpand = null;
  var ITALY_BOUNDS = [[36.4, 6.4], [47.2, 18.6]];
  var MAP_LANG = (typeof lang !== "undefined" && lang) ? lang : "it";

  var MAP_TEXT = {
    it: {
      dayShort: ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"],
      leafletError: "Impossibile caricare la mappa.",
      openUnknown: "Verifica sul sito",
      openNow: "Aperto ora", closedNow: "Chiuso ora",
      closesAt: "chiude alle ", opensAt: "apre alle ", tomorrow: " (domani)",
      cinemaNotLoaded: "Cinema non caricati. Riprova.",
      foodNotLoaded: "Ristoranti non caricati. Riprova.",
      statusCinemaNotLoaded: "⚠️ Cinema non caricati.", retry: "Riprova",
      loadingCinemas: "Carico i cinema d'Italia…",
      statusCinemaWithin: "🎬 {vis} di {total} cinema entro {km} km",
      statusRadiusExpanded: " · raggio allargato",
      statusCinemaInView: "🎬 {vis} di {total} cinema in vista",
      statusCinemaViewTotal: "🎬 {vis} cinema in vista · {total} in Italia",
      statusFood: "🍕 {n} ristoranti e fast food · {km} km",
      statusLoadingSuffix: " · carico…",
      locating: " · 📍 Cerco posizione…",
      locationActive: " · 📍 Posizione attiva",
      locationInactive: " · 📍 Posizione non attiva",
      permissionDenied: " · permesso negato",
      routeIdleInactiveMain: "Posizione non attiva", routeIdleInactiveSub: "Tocca 🎯 o Portami qui",
      routeIdleActiveMain: "Percorso in auto", routeIdleActiveSub: "Tocca Portami qui per calcolarlo",
      routeSubEst: "in auto · stima (strada non disponibile)",
      routeSubFallback: "in auto · dalla tua zona", routeSubDirect: "in auto dal tuo punto",
      routeEstBadge: " · stima", alreadyHere: "Sei già qui 🎉",
      calculatingRoute: "Calcolo il percorso…", calculating: "Calcolo…",
      gpsUnavailable: "GPS non disponibile: cerca un cinema o sposta la mappa.",
      positionFound: "Posizione trovata",
      distLine: "📏 {km} • {min} min in auto",
      badgeCinema: "🎬 Cinema", badgeRestaurant: "🍕 Ristorante",
      hoursLabel: "🕒 Orari", hoursFallback: "Orari non ufficiali · controlla spettacoli e biglietti sul sito del cinema",
      siteTickets: "🎟️ Sito / Biglietti", siteOfficial: "🌐 Sito ufficiale",
      searchSiteTickets: "🔎 Cerca sito e biglietti", searchSite: "🔎 Cerca sito",
      takeMeThere: "🚗 Portami qui",
      cinemaCount: "{n} cinema", nearTo: "Vicino a {name}", fromYou: "da te",
      nearestGroup: "Cinema più vicini a {name}",
      emptyCinemaUnavailable: "Cinema non disponibili", loadingCinemasShort: "Carico i cinema…",
      searchingCinemaNear: "Cerco cinema vicino a “{q}”…",
      noCinemaFoundFor: "Nessun cinema trovato per “{q}”.",
      noCinemaNear: "Nessun cinema vicino a “{label}”.", noCinemaFound: "Nessun cinema trovato",
      cinemasAt: "🎬 {n} cinema a {name}", cinemasNear: "🎬 {n} cinema vicini a {near}",
      siteSearchCinema: "cinema sito ufficiale biglietti", siteSearchRestaurant: "ristorante sito ufficiale"
    },
    en: {
      dayShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      leafletError: "Could not load the map.",
      openUnknown: "Check on site",
      openNow: "Open now", closedNow: "Closed now",
      closesAt: "closes at ", opensAt: "opens at ", tomorrow: " (tomorrow)",
      cinemaNotLoaded: "Cinemas not loaded. Try again.",
      foodNotLoaded: "Restaurants not loaded. Try again.",
      statusCinemaNotLoaded: "⚠️ Cinemas not loaded.", retry: "Retry",
      loadingCinemas: "Loading cinemas in Italy…",
      statusCinemaWithin: "🎬 {vis} of {total} cinemas within {km} km",
      statusRadiusExpanded: " · radius expanded",
      statusCinemaInView: "🎬 {vis} of {total} cinemas in view",
      statusCinemaViewTotal: "🎬 {vis} cinemas in view · {total} in Italy",
      statusFood: "🍕 {n} restaurants and fast food · {km} km",
      statusLoadingSuffix: " · loading…",
      locating: " · 📍 Finding location…",
      locationActive: " · 📍 Location on",
      locationInactive: " · 📍 Location off",
      permissionDenied: " · permission denied",
      routeIdleInactiveMain: "Location off", routeIdleInactiveSub: "Tap 🎯 or Take me there",
      routeIdleActiveMain: "Driving route", routeIdleActiveSub: "Tap Take me there to calculate it",
      routeSubEst: "by car · estimate (road unavailable)",
      routeSubFallback: "by car · from your area", routeSubDirect: "by car from your point",
      routeEstBadge: " · estimate", alreadyHere: "You are already here 🎉",
      calculatingRoute: "Calculating route…", calculating: "Calculating…",
      gpsUnavailable: "GPS unavailable: search a cinema or move the map.",
      positionFound: "Location found",
      distLine: "📏 {km} • {min} min by car",
      badgeCinema: "🎬 Cinema", badgeRestaurant: "🍕 Restaurant",
      hoursLabel: "🕒 Hours", hoursFallback: "Unofficial hours · check showtimes and tickets on the cinema site",
      siteTickets: "🎟️ Site / Tickets", siteOfficial: "🌐 Official site",
      searchSiteTickets: "🔎 Find site and tickets", searchSite: "🔎 Find site",
      takeMeThere: "🚗 Take me there",
      cinemaCount: "{n} cinemas", nearTo: "Near {name}", fromYou: "from you",
      nearestGroup: "Cinemas nearest to {name}",
      emptyCinemaUnavailable: "Cinemas unavailable", loadingCinemasShort: "Loading cinemas…",
      searchingCinemaNear: "Searching cinemas near “{q}”…",
      noCinemaFoundFor: "No cinemas found for “{q}”.",
      noCinemaNear: "No cinemas near “{label}”.", noCinemaFound: "No cinemas found",
      cinemasAt: "🎬 {n} cinemas in {name}", cinemasNear: "🎬 {n} cinemas near {near}",
      siteSearchCinema: "cinema official website tickets", siteSearchRestaurant: "restaurant official website"
    },
    fr: {
      dayShort: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
      leafletError: "Impossible de charger la carte.",
      openUnknown: "Vérifier sur le site",
      openNow: "Ouvert", closedNow: "Fermé",
      closesAt: "ferme à ", opensAt: "ouvre à ", tomorrow: " (demain)",
      cinemaNotLoaded: "Cinémas non chargés. Réessaie.",
      foodNotLoaded: "Restaurants non chargés. Réessaie.",
      statusCinemaNotLoaded: "⚠️ Cinémas non chargés.", retry: "Réessayer",
      loadingCinemas: "Chargement des cinémas en Italie…",
      statusCinemaWithin: "🎬 {vis} sur {total} cinémas dans {km} km",
      statusRadiusExpanded: " · rayon élargi",
      statusCinemaInView: "🎬 {vis} sur {total} cinémas visibles",
      statusCinemaViewTotal: "🎬 {vis} cinémas visibles · {total} en Italie",
      statusFood: "🍕 {n} restaurants et fast-food · {km} km",
      statusLoadingSuffix: " · chargement…",
      locating: " · 📍 Recherche de la position…",
      locationActive: " · 📍 Position active",
      locationInactive: " · 📍 Position inactive",
      permissionDenied: " · permission refusée",
      routeIdleInactiveMain: "Position inactive", routeIdleInactiveSub: "Touche 🎯 ou Emmène-moi",
      routeIdleActiveMain: "Itinéraire en voiture", routeIdleActiveSub: "Touche Emmène-moi pour le calculer",
      routeSubEst: "en voiture · estimation (route indisponible)",
      routeSubFallback: "en voiture · depuis ta zone", routeSubDirect: "en voiture depuis ton point",
      routeEstBadge: " · estimation", alreadyHere: "Tu es déjà ici 🎉",
      calculatingRoute: "Calcul de l'itinéraire…", calculating: "Calcul…",
      gpsUnavailable: "GPS indisponible : cherche un cinéma ou déplace la carte.",
      positionFound: "Position trouvée",
      distLine: "📏 {km} • {min} min en voiture",
      badgeCinema: "🎬 Cinéma", badgeRestaurant: "🍕 Restaurant",
      hoursLabel: "🕒 Horaires", hoursFallback: "Horaires non officiels · vérifie les séances et billets sur le site du cinéma",
      siteTickets: "🎟️ Site / Billets", siteOfficial: "🌐 Site officiel",
      searchSiteTickets: "🔎 Trouver site et billets", searchSite: "🔎 Trouver le site",
      takeMeThere: "🚗 Emmène-moi",
      cinemaCount: "{n} cinémas", nearTo: "Près de {name}", fromYou: "de toi",
      nearestGroup: "Cinémas les plus proches de {name}",
      emptyCinemaUnavailable: "Cinémas indisponibles", loadingCinemasShort: "Chargement des cinémas…",
      searchingCinemaNear: "Recherche de cinémas près de “{q}”…",
      noCinemaFoundFor: "Aucun cinéma trouvé pour “{q}”.",
      noCinemaNear: "Aucun cinéma près de “{label}”.", noCinemaFound: "Aucun cinéma trouvé",
      cinemasAt: "🎬 {n} cinémas à {name}", cinemasNear: "🎬 {n} cinémas près de {near}",
      siteSearchCinema: "cinéma site officiel billets", siteSearchRestaurant: "restaurant site officiel"
    }
  };

  // extra suggestion labels
  MAP_TEXT.it.citiesGroup = "Città"; MAP_TEXT.it.nearestCinemasGroup = "Cinema più vicini"; MAP_TEXT.it.cinemasGroup = "Cinema";
  MAP_TEXT.en.citiesGroup = "Cities"; MAP_TEXT.en.nearestCinemasGroup = "Nearest cinemas"; MAP_TEXT.en.cinemasGroup = "Cinemas";
  MAP_TEXT.fr.citiesGroup = "Villes"; MAP_TEXT.fr.nearestCinemasGroup = "Cinémas les plus proches"; MAP_TEXT.fr.cinemasGroup = "Cinémas";
  // toast labels
  MAP_TEXT.it.cinemasFound = "🎬 {n} cinema trovati"; MAP_TEXT.en.cinemasFound = "🎬 {n} cinemas found"; MAP_TEXT.fr.cinemasFound = "🎬 {n} cinémas trouvés";
  MAP_TEXT.it.routeClosed = "Percorso chiuso"; MAP_TEXT.en.routeClosed = "Route closed"; MAP_TEXT.fr.routeClosed = "Itinéraire fermé";
  MAP_TEXT.it.radiusCinema = "Raggio ricerca cinema"; MAP_TEXT.en.radiusCinema = "Cinema search radius"; MAP_TEXT.fr.radiusCinema = "Rayon de recherche cinéma";
  MAP_TEXT.it.radiusRestaurant = "Raggio ristoranti"; MAP_TEXT.en.radiusRestaurant = "Restaurant search radius"; MAP_TEXT.fr.radiusRestaurant = "Rayon de recherche restaurants";
  MAP_TEXT.it.restaurantNameFallback = "Ristorante"; MAP_TEXT.en.restaurantNameFallback = "Restaurant"; MAP_TEXT.fr.restaurantNameFallback = "Restaurant";

  function mapLang() { return (MAP_LANG === "it" || MAP_LANG === "en" || MAP_LANG === "fr") ? MAP_LANG : ((typeof lang !== "undefined" && (lang === "it" || lang === "en" || lang === "fr")) ? lang : "it"); }
  function mt(k) { var d = MAP_TEXT[mapLang()] || MAP_TEXT.it; if (Object.prototype.hasOwnProperty.call(d, k)) return d[k]; var b = MAP_TEXT.it; return (b && Object.prototype.hasOwnProperty.call(b, k)) ? b[k] : k; }
  function fmtTpl(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return (o && o[k] != null) ? o[k] : _; }); }
  function dayShorts() { return (MAP_TEXT[mapLang()] && MAP_TEXT[mapLang()].dayShort) || MAP_TEXT.it.dayShort; }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(m) {
    var t = $("toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(window.__mapToastTimer);
    window.__mapToastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }
  function mapLocale() { var l = mapLang(); return l === "en" ? "en-US" : l === "fr" ? "fr-FR" : "it-IT"; }
  function fmtInt(n) { return Number(n || 0).toLocaleString(mapLocale()); }

  function loadLeaflet(cb) {
    if (window.L) { cb(); return; }
    if (leafletLoading) {
      var t = setInterval(function () { if (window.L) { clearInterval(t); cb(); } }, 100);
      return;
    }
    leafletLoading = true;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "vendor/leaflet/leaflet.css";
    document.head.appendChild(link);
    var script = document.createElement("script");
    script.src = "vendor/leaflet/leaflet.js";
    script.onload = function () { leafletLoading = false; cb(); };
    script.onerror = function () {
      var fb = document.createElement("script");
      fb.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.min.js";
      fb.onload = function () { leafletLoading = false; cb(); };
      fb.onerror = function () { leafletLoading = false; toast(mt("leafletError")); };
      document.head.appendChild(fb);
    };
    document.head.appendChild(script);
  }

  function fetchWithTimeout(url, ms, opts) {
    opts = opts || {};
    var o = {};
    for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) {}
    if (ctrl) o.signal = ctrl.signal;
    var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, ms);
    return fetch(url, o).then(function (r) {
      clearTimeout(timer);
      return r;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function haversine(a, b) {
    var R = 6371000;
    var toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad;
    var dLon = (b.lon - a.lon) * toRad;
    var la1 = a.lat * toRad, la2 = b.lat * toRad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function fmtKm(m) {
    if (m == null) return "";
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + " m";
    return (m / 1000).toLocaleString(mapLocale(), { maximumFractionDigits: 1 }) + " km";
  }

  function fmtDuration(minutes) {
    minutes = Math.max(1, Math.round(minutes));
    if (minutes < 60) return minutes + " min";
    var h = Math.floor(minutes / 60), m = minutes % 60;
    return h + " h" + (m ? " " + m + " min" : "");
  }

  function norm(s) {
    return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function cleanWebsite(u) {
    if (!u) return "";
    u = String(u).trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) {
      if (/^www\.|^[a-z0-9-]+\.[a-z]{2,}/i.test(u)) u = "https://" + u; else return "";
    }
    return u;
  }

  /* ---------- Orari di apertura ---------- */

  var DAY_CODES = { Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 0 };
  var DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
  var DAY_ONLY_RE = /^(Mo|Tu|We|Th|Fr|Sa|Su)(\s*[-,]\s*(Mo|Tu|We|Th|Fr|Sa|Su))*$/i;
  var OPEN_UNKNOWN = { state: "unknown", label: null, detail: "" };

  function parseDayList(str) {
    if (/^(daily|everyday|24\/7)$/i.test(str)) return null;
    var days = {};
    var count = 0;
    String(str).split(",").forEach(function (tok) {
      tok = tok.trim();
      var m = tok.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su)$/);
      if (m) {
        var i = DAY_ORDER.indexOf(DAY_CODES[m[1]]), j = DAY_ORDER.indexOf(DAY_CODES[m[2]]);
        if (i >= 0 && j >= 0) {
          for (var k = i; ; k = (k + 1) % 7) {
            if (!days[DAY_ORDER[k]]) { days[DAY_ORDER[k]] = true; count++; }
            if (k === j) break;
          }
        }
        return;
      }
      var one = tok.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)$/);
      if (one) {
        var d = DAY_CODES[one[1]];
        if (!days[d]) { days[d] = true; count++; }
      }
    });
    return count ? days : {};
  }

  function normalizeDayNames(raw) {
    return String(raw)
      .replace(/\b(lun|lunedì|lunedi)\b/gi, "Mo")
      .replace(/\b(mar|martedì|martedi)\b/gi, "Tu")
      .replace(/\b(mer|mercoledì|mercoledi)\b/gi, "We")
      .replace(/\b(gio|giovedì|giovedi)\b/gi, "Th")
      .replace(/\b(ven|venerdì|venerdi)\b/gi, "Fr")
      .replace(/\b(sab|sabato)\b/gi, "Sa")
      .replace(/\b(dom|domenica)\b/gi, "Su");
  }

  function parseOpeningRules(raw) {
    var rules = [];
    if (!raw) return rules;
    var s = normalizeDayNames(raw).replace(/\s+/g, " ").trim();
    if (/(^|[^0-9])24\/7([^0-9]|$)/.test(s)) { rules.push({ days: null, ranges: [[0, 1440]] }); return rules; }
    s.split(";").forEach(function (group) {
      group = group.trim();
      if (!group) return;
      var rawParts = group.split(",");
      var parts = [];
      for (var i = 0; i < rawParts.length; i++) {
        var p = rawParts[i].trim();
        if (!p) continue;
        if (DAY_ONLY_RE.test(p) && i + 1 < rawParts.length) {
          rawParts[i + 1] = p + "," + rawParts[i + 1].trim();
        } else {
          parts.push(p);
        }
      }
      var lastDays = null;
      parts.forEach(function (part) {
        var days = lastDays, rest = part;
        var dm = part.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s+(.*)$/i);
        if (dm) {
          days = parseDayList(dm[1]);
          rest = dm[2];
          lastDays = days;
        }
        if (/^(off|closed)$/i.test(rest.trim())) return;
        if (days && Object.keys(days).length === 0) return;
        var ranges = [];
        var tre = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g;
        var tm;
        while ((tm = tre.exec(rest))) {
          var st = parseInt(tm[1], 10) * 60 + parseInt(tm[2], 10);
          var en = parseInt(tm[3], 10) * 60 + parseInt(tm[4], 10);
          if (st >= 1440) continue;
          if (en === 0) en = 1440;
          if (en <= st) en += 1440;
          ranges.push([st, en]);
        }
        if (ranges.length) rules.push({ days: days, ranges: ranges });
      });
    });
    return rules;
  }

  function rulesOpenAt(rules, date) {
    var day = date.getDay();
    var mins = date.getHours() * 60 + date.getMinutes();
    var yday = (day + 6) % 7;
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      var todayOk = !r.days || !!r.days[day];
      var ydayOk = !r.days || !!r.days[yday];
      for (var j = 0; j < r.ranges.length; j++) {
        var st = r.ranges[j][0], en = r.ranges[j][1];
        if (en <= 1440) {
          if (todayOk && mins >= st && mins < en) return true;
        } else {
          if (todayOk && mins >= st) return true;
          if (ydayOk && mins < (en - 1440)) return true;
        }
      }
    }
    return false;
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function computeOpenInfo(hoursRaw) {
    var rules = parseOpeningRules(hoursRaw);
    if (!rules.length) return { state: "unknown", label: mt("openUnknown"), detail: "" };
    var now = new Date();
    var nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes(), 0, 0);
    var open = rulesOpenAt(rules, nowDate);
    var change = null;
    for (var k = 1; k <= 7 * 1440; k++) {
      var d = new Date(nowDate.getTime() + k * 60000);
      if (rulesOpenAt(rules, d) !== open) { change = d; break; }
    }
    var detail = "";
    if (change) {
      var dayNow = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
      var dayCh = new Date(change.getFullYear(), change.getMonth(), change.getDate());
      var diffDays = Math.round((dayCh - dayNow) / 86400000);
      detail = (open ? mt("closesAt") : mt("opensAt")) + pad2(change.getHours()) + ":" + pad2(change.getMinutes());
      if (diffDays === 1) detail += mt("tomorrow");
      else if (diffDays > 1) detail += " (" + dayShorts()[change.getDay()] + ")";
    }
    return { state: open ? "open" : "closed", label: open ? mt("openNow") : mt("closedNow"), detail: detail };
  }

  function getOpenInfo(hoursRaw) {
    if (!hoursRaw) return { state: "unknown", label: mt("openUnknown"), detail: "" };
    var minute = Math.floor(Date.now() / 60000);
    var key = minute + "|" + hoursRaw;
    if (statusCache[key]) return statusCache[key];
    var oldKeys = Object.keys(statusCache);
    if (oldKeys.length > 600) {
      oldKeys.forEach(function (k) { if (k.indexOf(minute + "|") !== 0) delete statusCache[k]; });
    }
    var info = computeOpenInfo(hoursRaw);
    statusCache[key] = info;
    return info;
  }

  function prettyHours(raw) {
    return String(raw).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, function (m) { return dayShorts()[{ Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 0 }[m]]; });
  }

  /* ---------- Caricamento dati ---------- */

  function startLoading() { loadingCount++; var el = $("mapLoading"); if (el) el.hidden = false; }
  function stopLoading() { loadingCount = Math.max(0, loadingCount - 1); var el = $("mapLoading"); if (el && loadingCount === 0) el.hidden = true; }

  var OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
  ];

  function fetchOverpass(query, cb) {
    var endpoints = OVERPASS_ENDPOINTS.slice();
    var finished = false;
    var currentController = null;
    var overallTimer = setTimeout(function () {
      if (finished) return;
      finished = true;
      if (currentController) { try { currentController.abort(); } catch (e) {} }
      cb(new Error("timeout"), null);
    }, 30000);
    function finish(err, els) {
      if (finished) return;
      finished = true;
      clearTimeout(overallTimer);
      cb(err, els);
    }
    function tryNext(i) {
      if (finished) return;
      if (i >= endpoints.length) { finish(new Error("all endpoints failed"), null); return; }
      var controller = null;
      try { controller = new AbortController(); } catch (e) {}
      currentController = controller;
      var timer = setTimeout(function () { if (controller) { try { controller.abort(); } catch (e) {} } }, 15000);
      fetch(endpoints[i], {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
        body: "data=" + encodeURIComponent(query),
        signal: controller ? controller.signal : undefined
      }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); }).then(function (txt) {
        clearTimeout(timer);
        if (finished) return;
        var data = JSON.parse(txt);
        var els = (data && data.elements) ? data.elements : [];
        els = els.map(function (el) {
          if (el && typeof el.lat !== "number" && el.center) { el.lat = el.center.lat; el.lon = el.center.lon; }
          return el;
        }).filter(function (e) { return e && typeof e.lat === "number" && typeof e.lon === "number"; });
        finish(null, els);
      }).catch(function () {
        clearTimeout(timer);
        if (finished) return;
        tryNext(i + 1);
      });
    }
    tryNext(0);
  }

  function fromCinemaRecord(r) {
    var lat = Number(r.lat != null ? r.lat : r.a);
    var lon = Number(r.lng != null ? r.lng : r.o);
    var website = cleanWebsite(r.website || r.w || "");
    var tickets = cleanWebsite(r.ticketsUrl || r.website || r.w || "");
    return {
      id: String(r.id || ("c-" + lat + "-" + lon)),
      type: "cinema",
      name: r.name || r.n || "Cinema",
      lat: lat,
      lon: lon,
      addr: r.address || r.ad || "",
      city: r.city || r.c || "",
      region: r.region || "",
      website: website,
      ticketsUrl: tickets || website,
      hours: r.opening_hours || r.hours || r.h || "",
      verified: !!r.verified
    };
  }

  function fromOsmFood(el) {
    var t = el.tags || {};
    var street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
    return {
      id: "f" + (el.type || "n") + el.id,
      type: "restaurant",
      name: t.name || mt("restaurantNameFallback"),
      lat: el.lat,
      lon: el.lon,
      addr: street,
      city: t["addr:city"] || "",
      region: "",
      website: cleanWebsite(t.website || t["contact:website"] || t.url || ""),
      ticketsUrl: "",
      hours: t.opening_hours || ""
    };
  }

  function syncCinemas() {
    if (!window.CinemasData || typeof window.CinemasData.getAll !== "function") return;
    var all = window.CinemasData.getAll() || [];
    var list = [];
    for (var i = 0; i < all.length; i++) {
      var v = fromCinemaRecord(all[i]);
      if (v.name && isFinite(v.lat) && isFinite(v.lon)) list.push(v);
    }
    cinemas = list;
    rebuildSearchIndex();
    updateMarkers();
  }

  function rebuildSearchIndex() {
    cinemaIndex = [];
    var cityMap = {};
    for (var i = 0; i < cinemas.length; i++) {
      var v = cinemas[i];
      var n = norm(v.name), c = norm(v.city), r = norm(v.region);
      cinemaIndex.push({
        v: v,
        name: n,
        city: c,
        region: r,
        nameWords: n.split(/[^a-z0-9]+/).filter(Boolean),
        cityWords: c.split(/[^a-z0-9]+/).filter(Boolean),
        regionWords: r.split(/[^a-z0-9]+/).filter(Boolean)
      });
      if (c) {
        if (!cityMap[c]) cityMap[c] = { norm: c, name: v.city, region: v.region || "", count: 0, cinemas: [], latSum: 0, lonSum: 0 };
        var g = cityMap[c];
        g.count++;
        g.cinemas.push(v);
        g.latSum += v.lat;
        g.lonSum += v.lon;
        if (!g.region && v.region) g.region = v.region;
      }
    }
    cityIndex = Object.keys(cityMap).map(function (k) {
      var g = cityMap[k];
      return {
        norm: g.norm,
        name: g.name,
        region: g.region,
        count: g.count,
        cinemas: g.cinemas,
        lat: g.latSum / g.count,
        lon: g.lonSum / g.count,
        words: g.norm.split(/[^a-z0-9]+/).filter(Boolean)
      };
    });
    cityIndex.sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, mapLocale()); });
  }

  function loadCinemas() {
    if (cinemasLoaded || cinemasLoading) return;
    if (!window.CinemasData || typeof window.CinemasData.loadInitial !== "function") {
      cinemasError = true;
      updateStatus();
      return;
    }
    cinemasLoading = true;
    cinemasError = false;
    startLoading();
    updateStatus();
    window.CinemasData.loadInitial().then(function () {
      cinemasLoading = false;
      stopLoading();
      cinemasLoaded = true;
      syncCinemas();
      if (pendingExpand) {
        var p = pendingExpand;
        pendingExpand = null;
        expandRegion(p.lat, p.lon);
      }
    }).catch(function () {
      cinemasLoading = false;
      stopLoading();
      cinemasError = true;
      updateStatus();
      toast(mt("cinemaNotLoaded"));
    });
  }

  function originForFood() {
    if (searchLoc) return { lat: searchLoc.lat, lon: searchLoc.lon };
    if (userLoc) return { lat: userLoc.lat, lon: userLoc.lon };
    if (map) { var c = map.getCenter(); return { lat: c.lat, lon: c.lng }; }
    return null;
  }

  function queryFood(force) {
    if (!map) return;
    var o = originForFood();
    if (!o) return;
    var key = o.lat.toFixed(3) + "," + o.lon.toFixed(3) + "," + radius;
    if (!force && key === foodKey && (foodVenues.length || foodLoading)) return;
    foodRequestId++;
    var rid = foodRequestId;
    foodKey = key;
    foodLoading = true;
    foodError = false;
    startLoading();
    var q = '[out:json][timeout:15];(' +
      'node["amenity"~"^(restaurant|fast_food)$"](around:' + radius + ',' + o.lat + ',' + o.lon + ');' +
      'way["amenity"~"^(restaurant|fast_food)$"](around:' + radius + ',' + o.lat + ',' + o.lon + ');' +
      'relation["amenity"~"^(restaurant|fast_food)$"](around:' + radius + ',' + o.lat + ',' + o.lon + ');' +
      ');out center;';
    fetchOverpass(q, function (err, els) {
      if (rid !== foodRequestId) return;
      foodLoading = false;
      stopLoading();
      if (err) {
        foodError = true;
        updateMarkers();
        if (catFilter === "restaurant") toast(mt("foodNotLoaded"));
        return;
      }
      foodError = false;
      foodVenues = (els || []).map(fromOsmFood);
      Object.keys(markerCache).forEach(function (id) {
        if (id.charAt(0) === "f") {
          var m = markerCache[id];
          if (m && m._onMap) { try { map.removeLayer(m); } catch (e) {} }
          delete markerCache[id];
        }
      });
      updateMarkers();
    });
  }

  /* ---------- Marker ---------- */

  function iconFor(type) {
    if (type === "cinema") {
      if (!cinemaIcon) cinemaIcon = L.divIcon({ html: '<div class="vpin cinema">🎬</div>', className: "vpin-wrap", iconSize: [38, 46], iconAnchor: [19, 45] });
      return cinemaIcon;
    }
    if (!foodIcon) foodIcon = L.divIcon({ html: '<div class="vpin food">🍕</div>', className: "vpin-wrap", iconSize: [38, 46], iconAnchor: [19, 45] });
    return foodIcon;
  }

  function filteredVenues() {
    return catFilter === "cinema" ? cinemas : foodVenues;
  }

  function removeDomMarker(id) {
    var m = markerCache[id];
    if (!m) return;
    if (m._onMap) { try { map.removeLayer(m); } catch (e) {} m._onMap = false; }
    delete markerCache[id];
  }

  function clearDomMarkers() {
    Object.keys(markerCache).forEach(removeDomMarker);
  }

  function removeDotMarker(id) {
    var m = dotCache[id];
    if (!m) return;
    if (m._onMap) { try { map.removeLayer(m); } catch (e) {} m._onMap = false; }
    delete dotCache[id];
  }

  function clearDotMarkers() {
    Object.keys(dotCache).forEach(removeDotMarker);
  }

  function setPinSelected(id) {
    Object.keys(markerCache).forEach(function (key) {
      var m = markerCache[key];
      var el = m && m.getElement && m.getElement();
      if (!el) return;
      var pin = el.querySelector(".vpin");
      if (pin) pin.classList.toggle("sel", key === id);
    });
    Object.keys(dotCache).forEach(function (key) {
      var m = dotCache[key];
      if (!m || !m.setStyle) return;
      var sel = key === id;
      m.setStyle({
        radius: sel ? 7 : 4.5,
        weight: sel ? 2.5 : 1.5,
        fillColor: sel ? "#ec4899" : (m._fill || "#7c3aed")
      });
    });
  }

  function cinemaOrigin() {
    if (userLoc) return { lat: userLoc.lat, lon: userLoc.lon };
    if (searchLoc) return { lat: searchLoc.lat, lon: searchLoc.lon };
    return null;
  }

  function countCinemasWithin(origin, maxDist) {
    var n = 0;
    for (var i = 0; i < cinemas.length; i++) {
      var c = cinemas[i];
      if (haversine(origin, { lat: c.lat, lon: c.lon }) <= maxDist) n++;
    }
    return n;
  }

  function updateMarkers() {
    if (!map || !window.L) return;
    var list = filteredVenues();
    var bounds = map.getBounds().pad(0.2);
    var center = map.getCenter();
    var centerPt = { lat: center.lat, lon: center.lng };
    var origin = catFilter === "cinema" ? cinemaOrigin() : originForFood();
    var useOrigin = !!origin && bounds.contains([origin.lat, origin.lon]);
    var refPoint = useOrigin ? origin : centerPt;
    var effRadius = cinemaRadius;
    cinemaRadiusApplied = false;
    if (catFilter === "cinema" && useOrigin) {
      if (!countCinemasWithin(origin, effRadius) && effRadius < 80000) effRadius = 80000;
      activeCinemaRadius = effRadius;
      activeCinemaTotal = countCinemasWithin(origin, effRadius);
      cinemaRadiusApplied = true;
    }
    var vis = [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (!bounds.contains([v.lat, v.lon])) continue;
      var dist = haversine(refPoint, { lat: v.lat, lon: v.lon });
      if (catFilter === "cinema" && useOrigin && dist > effRadius) continue;
      vis.push({ v: v, dist: dist });
    }
    vis.sort(function (a, b) { return a.dist - b.dist; });
    visibleTotal = vis.length;
    var max = catFilter === "cinema"
      ? (map.getZoom() <= 8 ? MAX_CINEMA_DOTS : MAX_CINEMA_PINS)
      : MAX_FOOD_MARKERS;
    if (vis.length > max) vis = vis.slice(0, max);
    if (selectedVenue && selectedVenue.id) {
      var hasSel = false;
      for (var k = 0; k < vis.length; k++) if (vis[k].v.id === selectedVenue.id) { hasSel = true; break; }
      if (!hasSel) {
        for (var j = 0; j < list.length; j++) {
          if (list[j].id !== selectedVenue.id) continue;
          var sv = list[j];
          if (!bounds.contains([sv.lat, sv.lon])) break;
          var sd = haversine(refPoint, { lat: sv.lat, lon: sv.lon });
          if (!(catFilter === "cinema" && useOrigin && sd > effRadius)) {
            vis.push({ v: sv, dist: sd });
            vis.sort(function (a, b) { return a.dist - b.dist; });
          }
          break;
        }
      }
    }
    var venues = vis.map(function (x) { return x.v; });
    var useDots = map.getZoom() <= 8 && typeof L.circleMarker === "function";
    if (useDots) {
      clearDomMarkers();
      var wantedDots = {};
      venues.forEach(function (v) { wantedDots[v.id] = true; });
      Object.keys(dotCache).forEach(function (id) { if (!wantedDots[id]) removeDotMarker(id); });
      venues.forEach(function (v) {
        var m = dotCache[v.id];
        if (!m) {
          var fill = v.type === "cinema" ? "#7c3aed" : "#0ea5e9";
          m = L.circleMarker([v.lat, v.lon], {
            radius: 4.5, color: "#ffffff", weight: 1.5,
            fillColor: fill, fillOpacity: 0.95,
            renderer: canvasRenderer || undefined,
            bubblingMouseEvents: false
          });
          m._fill = fill;
          m.on("click", function (e) {
            if (e && e.originalEvent && L.DomEvent && L.DomEvent.stopPropagation) L.DomEvent.stopPropagation(e.originalEvent);
            showVenueSheet(v);
          });
          dotCache[v.id] = m;
        }
        if (!m._onMap) { m.addTo(map); m._onMap = true; }
        var sel = v.id === selectedVenueId;
        m.setStyle({
          radius: sel ? 7 : 4.5,
          weight: sel ? 2.5 : 1.5,
          fillColor: sel ? "#ec4899" : m._fill
        });
      });
    } else {
      clearDotMarkers();
      var wanted = {};
      venues.forEach(function (v) { wanted[v.id] = true; });
      Object.keys(markerCache).forEach(function (id) { if (!wanted[id]) removeDomMarker(id); });
      venues.forEach(function (v) {
        var m = markerCache[v.id];
        if (!m) {
          m = L.marker([v.lat, v.lon], { icon: iconFor(v.type), title: v.name, keyboard: false, bubblingMouseEvents: false });
          m.on("click", function (e) {
            if (e && e.originalEvent && L.DomEvent && L.DomEvent.stopPropagation) L.DomEvent.stopPropagation(e.originalEvent);
            showVenueSheet(v);
          });
          markerCache[v.id] = m;
        }
        if (!m._onMap) { m.addTo(map); m._onMap = true; }
        var el = m.getElement && m.getElement();
        if (el) {
          var pin = el.querySelector(".vpin");
          if (pin) pin.classList.toggle("sel", v.id === selectedVenueId);
        }
      });
    }
    visibleVenues = venues;
    updateStatus();
  }

  function updateZoomClass() {
    var wrap = $("mapWrap");
    if (wrap && map) wrap.classList.toggle("zoom-far", map.getZoom() <= 8);
  }

  function bindRetry() {
    var rb = $("mapRetryBtn");
    if (!rb) return;
    rb.addEventListener("click", function () {
      if (cinemasError) loadCinemas();
      if (foodError) queryFood(true);
      if (!cinemasError && !foodError) updateMarkers();
    });
  }

  function updateStatus() {
    var st = $("mapStatus");
    if (!st) return;
    if (cinemasError && !cinemasLoaded) {
      st.innerHTML = mt("statusCinemaNotLoaded") + ' <button type="button" class="btn map-mini" id="mapRetryBtn">' + mt("retry") + '</button>';
      bindRetry();
      return;
    }
    if (!cinemasLoaded && cinemasLoading) {
      st.textContent = mt("loadingCinemas");
      return;
    }
    var html;
    if (catFilter === "cinema") {
      var visCine = visibleVenues.length;
      if (cinemaRadiusApplied) {
        html = fmtTpl(mt("statusCinemaWithin"), { vis: fmtInt(visCine), total: fmtInt(activeCinemaTotal), km: (activeCinemaRadius / 1000) });
        if (activeCinemaTotal > visCine) { /* already in template */ }
        if (activeCinemaRadius > cinemaRadius) html += mt("statusRadiusExpanded");
      } else if (visibleTotal > visCine) {
        html = fmtTpl(mt("statusCinemaInView"), { vis: fmtInt(visCine), total: fmtInt(visibleTotal) });
      } else {
        html = fmtTpl(mt("statusCinemaViewTotal"), { vis: fmtInt(visCine), total: fmtInt(cinemas.length) });
      }
    } else {
      html = fmtTpl(mt("statusFood"), { n: fmtInt(foodVenues.length), km: (radius / 1000) }) + (foodLoading ? mt("statusLoadingSuffix") : "");
    }
    if (locating) html += mt("locating");
    else if (userLoc) html += mt("locationActive") + (userAccuracy ? " (±" + Math.round(userAccuracy) + " m)" : "");
    else if (geoFailed) html += mt("locationInactive") + (geoDenied ? mt("permissionDenied") : "");
    else if (!searchLoc) html += " · 📍 🎯";
    var retryBtn = (foodError && catFilter === "restaurant") ? ' <button type="button" class="btn map-mini" id="mapRetryBtn">' + mt("retry") + '</button>' : "";
    st.innerHTML = esc(html) + retryBtn;
    bindRetry();
  }

  /* ---------- Percorso in auto + strada sulla mappa ---------- */

  function clearRoute() {
    routeSeq++;
    routeActive = false;
    lastRoutePoints = null;
    lastRouteRes = null;
    lastRouteFallback = false;
    if (map && routeLayers.length) {
      routeLayers.forEach(function (l) { try { map.removeLayer(l); } catch (e) {} });
    }
    routeLayers = [];
    setRouteBadge("");
  }

  function drawRoute(points, fallback) {
    if (!map || !window.L || !points || points.length < 2) return;
    if (fallback) {
      routeLayers.push(L.polyline(points, {
        color: "#1d4ed8", weight: 9, opacity: 0.35,
        lineCap: "round", lineJoin: "round", interactive: false
      }).addTo(map));
      routeLayers.push(L.polyline(points, {
        color: "#3b82f6", weight: 5, opacity: 0.95, dashArray: "2 10",
        lineCap: "round", lineJoin: "round", interactive: false
      }).addTo(map));
    } else {
      routeLayers.push(L.polyline(points, {
        color: "#1d4ed8", weight: 10, opacity: 0.35,
        lineCap: "round", lineJoin: "round", interactive: false
      }).addTo(map));
      routeLayers.push(L.polyline(points, {
        color: "#2563eb", weight: 5.5, opacity: 1,
        lineCap: "round", lineJoin: "round", interactive: false
      }).addTo(map));
    }
    routeActive = true;
  }

  function paintRoute(main, sub) {
    var el = $("sheetRoute");
    if (!el) return;
    el.innerHTML = '<span class="vs-route-ico">🚗</span><div><span class="vs-route-main">' + esc(main) + '</span><span class="sub">' + esc(sub) + '</span></div>';
  }

  function setRouteBadge(text) {
    var badge = $("mapRouteBadge");
    var txt = $("mapRouteText");
    if (!badge || !txt) return;
    if (!text) { badge.hidden = true; txt.textContent = ""; return; }
    txt.textContent = text;
    badge.hidden = false;
  }

  function paintRouteIdle(v) {
    if (!userLoc) {
      paintRoute(mt("routeIdleInactiveMain"), mt("routeIdleInactiveSub"));
      return;
    }
    paintRoute(mt("routeIdleActiveMain"), mt("routeIdleActiveSub"));
  }

  function paintRouteResult(res, fromFallback) {
    var dist = fmtKm(res.km * 1000);
    var time = fmtDuration(res.minutes);
    var sub = res.est ? mt("routeSubEst") : (fromFallback ? mt("routeSubFallback") : mt("routeSubDirect"));
    paintRoute(time + " · " + dist, sub);
    setRouteBadge(dist + " · " + time + (res.est ? mt("routeEstBadge") : ""));
  }

  function fitRouteBounds(origin, v) {
    if (!map || !window.L) return;
    var b = L.latLngBounds([[origin.lat, origin.lon], [v.lat, v.lon]]);
    map.fitBounds(b, { paddingTopLeft: [40, 150], paddingBottomRight: [40, 240], maxZoom: 15, animate: true });
  }

  function startRoute(v, fallbackOrigin) {
    if (!v || !map) return;
    var run = function (origin, fromFallback) {
      if (!origin) return;
      if (Math.abs(origin.lat - v.lat) < 0.00002 && Math.abs(origin.lon - v.lon) < 0.00002) {
        paintRoute(mt("alreadyHere"), "");
        setRouteBadge("");
        return;
      }
      clearRoute();
      var seq = routeSeq;
      var key = origin.lat.toFixed(4) + "," + origin.lon.toFixed(4) + ";" + v.lat.toFixed(4) + "," + v.lon.toFixed(4);
      var cached = routeCache.get(key);
      if (cached) {
        drawRoute(cached.points, false);
        paintRouteResult(cached, fromFallback);
        lastRoutePoints = cached.points; lastRouteRes = cached; lastRouteFallback = fromFallback;
        fitRouteBounds(origin, v);
        return;
      }
      paintRoute(mt("calculatingRoute"), fromFallback ? mt("routeSubFallback") : mt("routeSubDirect"));
      setRouteBadge(mt("calculating"));
      var url = "https://router.project-osrm.org/route/v1/driving/" +
        origin.lon + "," + origin.lat + ";" + v.lon + "," + v.lat + "?overview=full&geometries=geojson&alternatives=false&steps=false";
      fetchWithTimeout(url, 6000, { headers: { "Accept": "application/json" } }).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      }).then(function (d) {
        if (!d || d.code !== "Ok" || !d.routes || !d.routes[0] || typeof d.routes[0].duration !== "number") throw new Error("no route");
        var route = d.routes[0];
        var pts = [];
        if (route.geometry && Array.isArray(route.geometry.coordinates)) {
          route.geometry.coordinates.forEach(function (c) {
            if (c && c.length >= 2) pts.push([c[1], c[0]]);
          });
        }
        if (pts.length < 2) pts = [[origin.lat, origin.lon], [v.lat, v.lon]];
        var res = { minutes: Math.max(1, Math.round(route.duration / 60)), km: route.distance / 1000, points: pts, est: false };
        routeCache.set(key, res);
        if (seq !== routeSeq || !selectedVenue || selectedVenue.id !== v.id) return;
        drawRoute(res.points, false);
        paintRouteResult(res, fromFallback);
        lastRoutePoints = res.points; lastRouteRes = res; lastRouteFallback = fromFallback;
        fitRouteBounds(origin, v);
      }).catch(function () {
        var d = haversine(origin, v);
        var res = {
          minutes: Math.max(1, Math.round((d * 1.3) / (35000 / 60))),
          km: (d * 1.3) / 1000,
          points: [[origin.lat, origin.lon], [v.lat, v.lon]],
          est: true
        };
        if (seq !== routeSeq || !selectedVenue || selectedVenue.id !== v.id) return;
        drawRoute(res.points, true);
        paintRouteResult(res, fromFallback);
        lastRoutePoints = res.points; lastRouteRes = res; lastRouteFallback = fromFallback;
        fitRouteBounds(origin, v);
      });
    };
    var hasFallback = !!(fallbackOrigin && isFinite(fallbackOrigin.lat) && isFinite(fallbackOrigin.lon));
    requestUserLocation(function (ok) {
      if (ok) {
        run({ lat: userLoc.lat, lon: userLoc.lon }, false);
        return;
      }
      if (hasFallback) run({ lat: Number(fallbackOrigin.lat), lon: Number(fallbackOrigin.lon) }, true);
    }, { center: false, silent: hasFallback });
  }

  function siteSearchUrl(v) {
    var label = v.type === "cinema" ? mt("siteSearchCinema") : mt("siteSearchRestaurant");
    return "https://www.google.com/search?q=" + encodeURIComponent('"' + v.name + '" ' + (v.city || "") + " " + label);
  }

  /* ---------- Scheda luogo ---------- */

  function closeSheet() {
    var sheet = $("mapSheet");
    if (sheet) sheet.hidden = true;
    selectedVenue = null;
    selectedVenueId = null;
    setPinSelected(null);
  }

  function showVenueSheet(venue, opts) {
    opts = opts || {};
    clearRoute();
    selectedVenue = venue;
    selectedVenueId = venue.id;
    setPinSelected(venue.id);
    var sheet = $("mapSheet");
    var content = $("mapSheetContent");
    var title = $("mapSheetTitle");
    if (!sheet || !content) return;
    var info = getOpenInfo(venue.hours);
    var isCinema = venue.type === "cinema";
    var place = [venue.addr, venue.city].filter(Boolean).join(", ");
    if (venue.region) place = place ? place + " · " + venue.region : venue.region;
    var distLine = "";
    if (userLoc && isFinite(venue.lat) && isFinite(venue.lon)) {
      var _d = haversine(userLoc, { lat: venue.lat, lon: venue.lon });
      var _min = Math.max(2, Math.round((_d * 1.3) / 35000 * 60));
      distLine = '<div class="vs-addr">' + esc(fmtTpl(mt("distLine"), { km: fmtKm(_d), min: _min })) + '</div>';
    }
    var badge = isCinema
      ? '<span class="vs-badge cinema">' + mt("badgeCinema") + '</span>'
      : '<span class="vs-badge food">' + mt("badgeRestaurant") + '</span>';
    var stateCls = info.state === "open" ? "open" : info.state === "closed" ? "closed" : "unknown";
    var stateTxt = info.label + (info.detail ? " · " + info.detail : "");
    var hoursBlock = venue.hours
      ? '<div class="vs-hours"><div class="vs-k">' + mt("hoursLabel") + '</div><div>' + esc(prettyHours(venue.hours)) + '</div></div>'
      : '<div class="vs-hours"><div class="vs-k">' + mt("hoursLabel") + '</div><div class="mut">' + mt("hoursFallback") + '</div></div>';
    var site = isCinema ? (venue.ticketsUrl || venue.website) : venue.website;
    var siteBtn = site
      ? '<a class="btn pri vs-site" href="' + esc(site) + '" target="_blank" rel="noopener noreferrer">' + (isCinema ? mt("siteTickets") : mt("siteOfficial")) + '</a>'
      : '<a class="btn pri vs-site" href="' + esc(siteSearchUrl(venue)) + '" target="_blank" rel="noopener noreferrer">' + (isCinema ? mt("searchSiteTickets") : mt("searchSite")) + '</a>';
    var dirBtn = '<button type="button" class="btn vs-nav" id="sheetRouteBtn">' + mt("takeMeThere") + '</button>';

    if (title) title.textContent = venue.name;
    content.innerHTML =
      '<div class="vs-top">' + badge + '<span class="vs-state ' + stateCls + '">● ' + esc(stateTxt) + '</span></div>' +
      (place ? '<div class="vs-addr">📍 ' + esc(place) + '</div>' : '') +
      distLine +
      hoursBlock +
      '<div class="vs-route" id="sheetRoute"></div>' +
      '<div class="vs-actions">' + siteBtn + dirBtn + '</div>';

    sheet.hidden = false;
    attachSwipe(sheet);
    var routeBtn = $("sheetRouteBtn");
    if (routeBtn) routeBtn.addEventListener("click", function () { startRoute(venue); });
    paintRouteIdle(venue);
    if (!opts.noPan && map && map.panInside) {
      try {
        var sheetH = Math.min(window.innerHeight * 0.5, 400);
        map.panInside([venue.lat, venue.lon], { paddingTopLeft: [30, 140], paddingBottomRight: [30, sheetH] });
      } catch (e) {}
    }
  }

  function attachSwipe(sheet) {
    if (sheet.__swipeBound) return;
    sheet.__swipeBound = true;
    var startY = 0, currentY = 0, dragging = false;
    sheet.addEventListener("touchstart", function (e) { startY = (e.touches ? e.touches[0].clientY : e.clientY); currentY = startY; dragging = true; }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (!dragging) return;
      currentY = (e.touches ? e.touches[0].clientY : e.clientY);
      var dy = currentY - startY;
      if (dy > 0) sheet.style.transform = "translateY(" + dy + "px)";
    }, { passive: true });
    sheet.addEventListener("touchend", function () {
      if (!dragging) return;
      dragging = false;
      var dy = currentY - startY;
      sheet.style.transform = "";
      if (dy > 80) closeSheet();
    });
  }

  /* ---------- Posizione utente (pallino Google Maps) ---------- */

  function setUserMarker(lat, lon, accuracy) {
    if (!map) return;
    if (userMarker) { try { map.removeLayer(userMarker); } catch (e) {} userMarker = null; }
    if (userCircle) { try { map.removeLayer(userCircle); } catch (e) {} userCircle = null; }
    if (accuracy && accuracy > 60) {
      userCircle = L.circle([lat, lon], {
        radius: Math.min(accuracy, 2000), color: "#1a73e8", weight: 1, opacity: 0.35,
        fillColor: "#1a73e8", fillOpacity: 0.10, interactive: false
      }).addTo(map);
    }
    userMarker = L.marker([lat, lon], {
      icon: L.divIcon({ className: "user-dot-wrap", html: '<div class="user-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      interactive: false, keyboard: false, zIndexOffset: 1000
    }).addTo(map);
  }

  function expandRegion(lat, lon) {
    if (!lat || !lon) return;
    if (!cinemasLoaded) { pendingExpand = { lat: lat, lon: lon }; return; }
    if (window.CinemasData && typeof window.CinemasData.expandAround === "function") {
      try { window.CinemasData.expandAround(lat, lon); } catch (e) {}
    }
  }

  function requestUserLocation(cb, opts) {
    opts = opts || {};
    if (userLoc) { if (cb) cb(true); return; }
    if (cb) locatingCbs.push(cb);
    if (locating) return;
    if (!navigator.geolocation) {
      geoFailed = true;
      var cbs = locatingCbs; locatingCbs = [];
      cbs.forEach(function (fn) { try { fn(false); } catch (e) {} });
      if (!opts.silent) toast(mt("gpsUnavailable"));
      updateStatus();
      return;
    }
    locating = true;
    startLoading();
    navigator.geolocation.getCurrentPosition(function (pos) {
      locating = false;
      stopLoading();
      var newLat = pos.coords.latitude;
      var newLon = pos.coords.longitude;
      var newAcc = (typeof pos.coords.accuracy === "number") ? pos.coords.accuracy : 9999;
      // Filtra letture GPS poco precise
      if (newAcc > 200) {
        geoFailed = true;
        geoDenied = false;
        var poorCbs = locatingCbs; locatingCbs = [];
        poorCbs.forEach(function (fn) { try { fn(false); } catch (e) {} });
        if (!opts.silent) toast(mt("gpsUnavailable"));
        updateStatus();
        return;
      }
      // Filtra letture ridondanti (micro-movimenti)
      var prevLoc = userLoc;
      var moved = !prevLoc || haversine(prevLoc, { lat: newLat, lon: newLon }) > 8;
      var better = !userAccuracy || newAcc < (userAccuracy - 5);
      if (!moved && !better) {
        userAccuracy = Math.min(userAccuracy || newAcc, newAcc);
        geoFailed = false;
        geoDenied = false;
        updateStatus();
        var redCbs = locatingCbs; locatingCbs = [];
        redCbs.forEach(function (fn) { try { fn(true); } catch (e) {} });
        return;
      }
      userLoc = { lat: newLat, lon: newLon };
      userAccuracy = newAcc;
      geoFailed = false;
      geoDenied = false;
      searchLoc = null;
      foodKey = "";
      // Aggiornamento posizione separato dal ridisegno pesante della mappa
      setUserMarker(userLoc.lat, userLoc.lon, newAcc);
      updateStatus();
      if (map) {
        if (opts.center !== false) map.setView([userLoc.lat, userLoc.lon], 14, { animate: false });
        if (catFilter === "restaurant") queryFood(false);
        // Ridisegno pesante differito per evitare scatti su micro-movimenti
        (function () {
          var _m = map;
          setTimeout(function () { if (_m === map && map) updateMarkers(); }, 120);
        })();
        var sugInp = $("mapCity");
        var sugBox = $("mapSuggest");
        if (sugInp && sugBox && !sugBox.hidden && (sugInp.value || "").trim()) renderSuggestions(sugInp.value);
      }
      expandRegion(userLoc.lat, userLoc.lon);
      var cbs = locatingCbs; locatingCbs = [];
      cbs.forEach(function (fn) { try { fn(true); } catch (e) {} });
      if (routeActive && selectedVenue) startRoute(selectedVenue);
      else if (selectedVenue && $("mapSheet") && !$("mapSheet").hidden) paintRouteIdle(selectedVenue);
    }, function (err) {
      locating = false;
      geoFailed = true;
      geoDenied = !!(err && err.code === 1);
      stopLoading();
      var cbs = locatingCbs; locatingCbs = [];
      cbs.forEach(function (fn) { try { fn(false); } catch (e) {} });
      if (!opts.silent) toast(mt("gpsUnavailable"));
      updateStatus();
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }

  function centerOnUser(manual) {
    requestUserLocation(function (ok) {
      if (ok && manual) toast(mt("positionFound"));
    }, { center: true, silent: !manual });
  }

  /* ---------- Ricerca ---------- */

  function editDistance(a, b, max) {
    var la = a.length, lb = b.length;
    if (!la) return lb;
    if (!lb) return la;
    if (max != null && Math.abs(la - lb) > max) return max + 1;
    var d = [];
    var i, j;
    for (i = 0; i <= la; i++) d[i] = [i];
    for (j = 0; j <= lb; j++) d[0][j] = j;
    for (i = 1; i <= la; i++) {
      for (j = 1; j <= lb; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        var val = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) {
          val = Math.min(val, d[i - 2][j - 2] + 1);
        }
        d[i][j] = val;
      }
    }
    return d[la][lb];
  }

  function tokenFieldScore(token, field, words) {
    if (!field) return 0;
    var idx = field.indexOf(token);
    if (idx === 0) return 100;
    if (idx > 0) {
      for (var i = 0; i < words.length; i++) if (words[i].indexOf(token) === 0) return 85;
      return token.length <= 2 ? 0 : 70;
    }
    if (token.length < 3) return 0;
    var max = token.length >= 6 ? 2 : 1;
    var best = 0;
    for (i = 0; i < words.length; i++) {
      var w = words[i];
      if (Math.abs(w.length - token.length) > max) continue;
      var d = editDistance(token, w, max);
      if (d <= max) {
        var s = d === 1 ? (token.length >= 6 ? 60 : 55) : 40;
        if (s > best) best = s;
      }
    }
    return best;
  }

  function searchCinemasScored(q) {
    var nq = norm(q).trim();
    if (!nq) return [];
    var tokens = nq.split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < cinemaIndex.length; i++) {
      var c = cinemaIndex[i];
      var total = 0;
      var ok = true;
      var sawDirect = false;
      for (var j = 0; j < tokens.length; j++) {
        var t = tokens[j];
        var s1 = tokenFieldScore(t, c.name, c.nameWords);
        var s2 = tokenFieldScore(t, c.city, c.cityWords);
        var s3 = tokenFieldScore(t, c.region, c.regionWords);
        if (s1 >= 70 || s2 >= 70 || s3 >= 70) sawDirect = true;
        var best = Math.max(s1 * 1.15, s2, s3 * 0.8);
        if (best <= 0) { ok = false; break; }
        total += best;
      }
      if (!ok) continue;
      if (c.name === nq) total += 120;
      else if (c.name.indexOf(nq) === 0) total += 80;
      if (c.city === nq) total += 105;
      else if (c.city.indexOf(nq) === 0) total += 90;
      if (c.region === nq) total += 70;
      else if (c.region.indexOf(nq) === 0) total += 55;
      if (nq.length <= 2 && c.city.indexOf(nq) === 0) total += 30;
      var dist = userLoc ? haversine(userLoc, { lat: c.v.lat, lon: c.v.lon }) : null;
      out.push({ v: c.v, score: total, direct: sawDirect, dist: dist });
    }
    var anyDirect = out.some(function (x) { return x.direct; });
    if (anyDirect) out = out.filter(function (x) { return x.direct; });
    if (userLoc) {
      var within = out.filter(function (x) { return x.dist <= cinemaRadius; });
      if (!within.length && cinemaRadius < 80000) within = out.filter(function (x) { return x.dist <= 80000; });
      if (within.length) out = within;
      out.sort(function (a, b) { return a.dist - b.dist || b.score - a.score || a.v.name.localeCompare(b.v.name, mapLocale()); });
    } else {
      out.sort(function (a, b) { return b.score - a.score || a.v.name.localeCompare(b.v.name, mapLocale()); });
    }
    return out;
  }

  function searchCinemas(q) {
    return searchCinemasScored(q).map(function (x) { return x.v; });
  }

  function citySuggestions(q, limit) {
    var nq = norm(q).trim();
    if (!nq) return [];
    var tokens = nq.split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < cityIndex.length; i++) {
      var g = cityIndex[i];
      var total = 0;
      var ok = true;
      var sawDirect = false;
      for (var j = 0; j < tokens.length; j++) {
        var s = tokenFieldScore(tokens[j], g.norm, g.words);
        if (s >= 70) sawDirect = true;
        if (s <= 0) { ok = false; break; }
        total += s;
      }
      if (!ok) continue;
      if (g.norm === nq) total += 200;
      else if (g.norm.indexOf(nq) === 0) total += 140;
      if (nq.length <= 2 && g.norm.indexOf(nq) === 0) total += 50;
      out.push({ g: g, score: total, direct: sawDirect });
    }
    var anyDirect = out.some(function (x) { return x.direct; });
    if (anyDirect) out = out.filter(function (x) { return x.direct; });
    out.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (b.g.count !== a.g.count) return b.g.count - a.g.count;
      return a.g.name.localeCompare(b.g.name, mapLocale());
    });
    return out.slice(0, limit || 6).map(function (x) { return x.g; });
  }

  function nearestCinemas(lat, lon, limit, maxDist) {
    var out = [];
    for (var i = 0; i < cinemas.length; i++) {
      var v = cinemas[i];
      var d = haversine({ lat: lat, lon: lon }, { lat: v.lat, lon: v.lon });
      if (maxDist && d > maxDist) continue;
      out.push({ v: v, dist: d });
    }
    out.sort(function (a, b) { return a.dist - b.dist; });
    return out.slice(0, limit || 8);
  }

  function nearestCinemasSmart(lat, lon, limit) {
    var out = nearestCinemas(lat, lon, limit, cinemaRadius);
    if (!out.length && cinemaRadius < 80000) out = nearestCinemas(lat, lon, limit, 80000);
    if (!out.length) out = nearestCinemas(lat, lon, limit);
    return out;
  }

  function isFoodQuery(q) {
    return /(^|\s)(pizzeria|pizzerie|ristorante|ristoranti|restaurant|fast\s*food|fastfood|burger|hamburger|sushi|pub|trattoria|osteria|paninoteca|kebab|gelateria|birreria|steakhouse|mcdonald|mcdonalds|kfc)(\s|$)/.test(norm(q));
  }

  function geocodeQuery(q, cb) {
    var key = norm(q).trim();
    if (!key) { cb(null); return; }
    if (Object.prototype.hasOwnProperty.call(geocodeCache, key)) { cb(geocodeCache[key]); return; }
    if (isFoodQuery(key)) { cb(null); return; }
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=3&countrycodes=it&accept-language=it&q=" + encodeURIComponent(q);
    fetchWithTimeout(url, 6500, { headers: { "Accept": "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("geocode");
      return r.json();
    }).then(function (list) {
      var pick = null;
      if (Array.isArray(list)) {
        for (var i = 0; i < list.length; i++) {
          var it = list[i];
          var cls = it.class || it.class_name || "";
          var typ = it.type || "";
          if (cls === "place" || (cls === "boundary" && typ === "administrative") || (cls === "boundary" && typ === "postal_code")) { pick = it; break; }
        }
      }
      if (!pick || !isFinite(Number(pick.lat)) || !isFinite(Number(pick.lon))) {
        geocodeCache[key] = null;
        cb(null);
        return;
      }
      var res = {
        lat: Number(pick.lat),
        lon: Number(pick.lon),
        label: pick.name || String(pick.display_name || q).split(",")[0].trim() || q
      };
      geocodeCache[key] = res;
      cb(res);
    }).catch(function () { cb(null); });
  }

  function hideSuggestions() {
    suggestSeq++;
    if (suggestTimer) { clearTimeout(suggestTimer); suggestTimer = null; }
    var box = $("mapSuggest");
    if (box) { box.hidden = true; box.innerHTML = ""; }
    currentSuggestions = [];
    var inp = $("mapCity");
    if (inp) inp.setAttribute("aria-expanded", "false");
  }

  function suggestionItemHtml(item, idx, nearLabel) {
    if (item.kind === "city") {
      var g = item.group;
      return '<button type="button" class="map-suggest-item city" role="option" data-suggest-index="' + idx + '">' +
        '<span class="ms-name">📍 ' + esc(g.name) + '</span>' +
        '<span class="ms-meta">' + esc([g.region, fmtTpl(mt("cinemaCount"), { n: g.count })].filter(Boolean).join(" · ")) + '</span>' +
        '</button>';
    }
    var v = item.venue;
    var dist = item.dist != null ? item.dist : (userLoc ? haversine(userLoc, { lat: v.lat, lon: v.lon }) : null);
    var metaParts = [];
    if (nearLabel) metaParts.push(fmtTpl(mt("nearTo"), { name: nearLabel }));
    else {
      if (v.city) metaParts.push(v.city);
      if (v.region) metaParts.push(v.region);
    }
    if (dist != null) metaParts.push(fmtKm(dist) + " " + mt("fromYou"));
    var meta = metaParts.join(" · ");
    return '<button type="button" class="map-suggest-item" role="option" data-suggest-index="' + idx + '" data-cinema-id="' + esc(v.id) + '">' +
      '<span class="ms-name">' + esc(v.name) + '</span>' +
      (meta ? '<span class="ms-meta">' + esc(meta) + '</span>' : '') +
      '</button>';
  }

  function paintSuggestions(box, items, nearLabel) {
    currentSuggestions = items;
    var html = "";
    if (nearLabel) {
      html += '<div class="map-suggest-group">' + fmtTpl(mt("nearestGroup"), { name: nearLabel }) + '</div>';
      items.forEach(function (item, idx) { html += suggestionItemHtml(item, idx, nearLabel); });
    } else {
      var cityItems = items.filter(function (it) { return it.kind === "city"; });
      var cinemaItems = items.filter(function (it) { return it.kind !== "city"; });
      if (cityItems.length && cinemaItems.length) {
        html += '<div class="map-suggest-group">' + mt("citiesGroup") + '</div>';
        items.forEach(function (item, idx) { if (item.kind === "city") html += suggestionItemHtml(item, idx, null); });
        html += '<div class="map-suggest-group">' + (userLoc ? mt("nearestCinemasGroup") : mt("cinemasGroup")) + '</div>';
        items.forEach(function (item, idx) { if (item.kind !== "city") html += suggestionItemHtml(item, idx, null); });
      } else {
        items.forEach(function (item, idx) { html += suggestionItemHtml(item, idx, null); });
      }
    }
    box.innerHTML = html;
    box.hidden = false;
    var inp = $("mapCity");
    if (inp) inp.setAttribute("aria-expanded", "true");
  }

  function renderSuggestions(q) {
    var box = $("mapSuggest");
    if (!box) return;
    q = (q || "").trim();
    if (!q) { hideSuggestions(); return; }
    if (!cinemasLoaded) {
      box.innerHTML = '<div class="map-suggest-empty">' + (cinemasError ? mt("emptyCinemaUnavailable") : mt("loadingCinemasShort")) + '</div>';
      box.hidden = false;
      currentSuggestions = [];
      var inpLoad = $("mapCity");
      if (inpLoad) inpLoad.setAttribute("aria-expanded", "true");
      return;
    }
    var nq = norm(q).trim();
    var cityLimit = nq.length <= 2 ? 6 : 4;
    var cinemaLimit = nq.length <= 2 ? 4 : 8;
    var cities = citySuggestions(q, cityLimit);
    var scored = searchCinemasScored(q);
    var cityItems = cities.map(function (g) { return { kind: "city", group: g }; });
    var cinemaItems = scored.slice(0, cinemaLimit).map(function (x) { return { kind: "cinema", venue: x.v, dist: x.dist }; });
    if (suggestTimer) { clearTimeout(suggestTimer); suggestTimer = null; }
    var seq = ++suggestSeq;
    if (cityItems.length || cinemaItems.length) {
      paintSuggestions(box, cityItems.concat(cinemaItems), null);
      return;
    }
    if (nq.length >= 3 && !isFoodQuery(nq)) {
      box.innerHTML = '<div class="map-suggest-empty">' + fmtTpl(mt("searchingCinemaNear"), { q: esc(q) }) + '</div>';
      box.hidden = false;
      currentSuggestions = [];
      var inp0 = $("mapCity");
      if (inp0) inp0.setAttribute("aria-expanded", "true");
      suggestTimer = setTimeout(function () {
        suggestTimer = null;
        geocodeQuery(q, function (res) {
          if (seq !== suggestSeq) return;
          var inp = $("mapCity");
          if (!inp || norm(inp.value || "").trim() !== nq) return;
          if (!res) {
            box.innerHTML = '<div class="map-suggest-empty">' + fmtTpl(mt("noCinemaFoundFor"), { q: esc(q) }) + '</div>';
            currentSuggestions = [];
            box.hidden = false;
            inp.setAttribute("aria-expanded", "true");
            return;
          }
          var near = nearestCinemasSmart(res.lat, res.lon, 8);
          if (!near.length) {
            box.innerHTML = '<div class="map-suggest-empty">' + fmtTpl(mt("noCinemaNear"), { label: esc(res.label) }) + '</div>';
            currentSuggestions = [];
            box.hidden = false;
            inp.setAttribute("aria-expanded", "true");
            return;
          }
          var items = near.map(function (x) { return { kind: "cinema", venue: x.v, dist: x.dist }; });
          paintSuggestions(box, items, res.label);
        });
      }, 320);
      return;
    }
    box.innerHTML = '<div class="map-suggest-empty">' + mt("noCinemaFound") + '</div>';
    currentSuggestions = [];
    box.hidden = false;
    var inpEmpty = $("mapCity");
    if (inpEmpty) inpEmpty.setAttribute("aria-expanded", "true");
  }

  function selectCinema(v) {
    if (!v || !map) return;
    searchSeq++;
    catFilter = "cinema";
    updateChips();
    hideSuggestions();
    var inp = $("mapCity");
    if (inp) inp.value = v.name;
    if (map.flyTo) map.flyTo([v.lat, v.lon], 15, { duration: 0.8, easeLinearity: 0.25 });
    else map.setView([v.lat, v.lon], 15);
    showVenueSheet(v, { noPan: true });
    if (map.once) map.once("moveend", updateMarkers);
    setTimeout(updateMarkers, 900);
  }

  function selectCity(g) {
    if (!g || !map) return;
    searchSeq++;
    catFilter = "cinema";
    updateChips();
    hideSuggestions();
    clearRoute();
    closeSheet();
    var inp = $("mapCity");
    if (inp) inp.value = g.name;
    if (g.count === 1 && g.cinemas && g.cinemas[0]) {
      selectCinema(g.cinemas[0]);
      return;
    }
    var pts = g.cinemas.map(function (v) { return [v.lat, v.lon]; });
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 15 });
    setTimeout(updateMarkers, 80);
         toast(fmtTpl(mt("cinemasAt"), { n: g.count, name: g.name }));
  }

  function selectSuggestion(item) {
    if (!item) return;
    if (item.kind === "city") selectCity(item.group);
    else selectCinema(item.venue);
  }

  function showSearchMatches(matches, nearLabel) {
    if (!matches || !matches.length) return;
    if (userLoc) {
      matches = matches.slice().sort(function (a, b) {
        return haversine(userLoc, { lat: a.lat, lon: a.lon }) - haversine(userLoc, { lat: b.lat, lon: b.lon });
      });
    }
    if (matches.length === 1) { selectCinema(matches[0]); return; }
    catFilter = "cinema";
    updateChips();
    clearRoute();
    closeSheet();
    var pts = matches.map(function (v) { return [v.lat, v.lon]; });
    map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 15 });
    setTimeout(updateMarkers, 80);
    hideSuggestions();
    if (nearLabel) toast(fmtTpl(mt("cinemasNear"), { n: matches.length, near: nearLabel }));
    else toast(fmtTpl(mt("cinemasFound"), { n: matches.length }));
  }

  function search(q) {
    q = (q || "").trim();
    if (!q || !map) return;
    if (!cinemasLoaded) {
      toast(cinemasError ? mt("emptyCinemaUnavailable") + "." : mt("loadingCinemasShort"));
      return;
    }
    var nq = norm(q).trim();
    var seq = ++searchSeq;
    var matches = searchCinemas(q);
    if (matches.length) {
      showSearchMatches(matches.slice(0, 30), null);
      return;
    }
    if (nq.length >= 3 && !isFoodQuery(nq)) {
      hideSuggestions();
      toast(fmtTpl(mt("searchingCinemaNear").replace(/“|”/g, '"'), { q: q }));
      geocodeQuery(q, function (res) {
        if (seq !== searchSeq) return;
        if (!res) { toast(fmtTpl(mt("noCinemaFoundFor").replace(/“|”/g, '"'), { q: q })); return; }
        var near = nearestCinemasSmart(res.lat, res.lon, 8);
        if (!near.length) { toast(fmtTpl(mt("noCinemaFoundFor").replace(/“|”/g, '"'), { q: q })); return; }
        showSearchMatches(near.map(function (x) { return x.v; }), res.label);
      });
      return;
    }
    hideSuggestions();
    toast(fmtTpl(mt("noCinemaFoundFor").replace(/“|”/g, '"'), { q: q }));
  }

  /* ---------- Interfaccia mappa ---------- */

  function updateChips() {
    var btns = document.querySelectorAll("[data-mapcat]");
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute("data-mapcat") === catFilter;
      btns[i].classList.toggle("on", on);
      btns[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    var rs = $("mapRadius");
    if (rs) {
      var opts = catFilter === "cinema"
        ? [[30000, "30 km"], [40000, "40 km"], [50000, "50 km"], [80000, "80 km"]]
        : [[10000, "10 km"], [25000, "25 km"], [50000, "50 km"]];
      var cur = catFilter === "cinema" ? cinemaRadius : radius;
      var sig = catFilter + ":" + opts.map(function (o) { return o[0]; }).join(",");
      if (rs.getAttribute("data-opts") !== sig) {
        rs.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join("");
        rs.setAttribute("data-opts", sig);
      }
      rs.value = String(cur);
      rs.style.display = "";
      rs.setAttribute("aria-label", catFilter === "cinema" ? mt("radiusCinema") : mt("radiusRestaurant"));
    }
  }

  function onMapMove() {
    updateZoomClass();
    clearTimeout(moveTimer);
    moveTimer = setTimeout(updateMarkers, 150);
  }

  function bindUiOnce() {
    var cityBtn = $("mapCityBtn");
    if (cityBtn) cityBtn.addEventListener("click", function () {
      var inp = $("mapCity");
      search(inp ? inp.value : "");
    });
    var cityInput = $("mapCity");
    if (cityInput) {
      cityInput.addEventListener("input", function () { renderSuggestions(cityInput.value || ""); });
      cityInput.addEventListener("focus", function () { if ((cityInput.value || "").trim()) renderSuggestions(cityInput.value); });
      cityInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (currentSuggestions.length === 1) selectSuggestion(currentSuggestions[0]);
          else search(cityInput.value || "");
        } else if (e.key === "Escape") {
          hideSuggestions();
        }
      });
      cityInput.addEventListener("blur", function () { setTimeout(hideSuggestions, 160); });
    }
    var suggest = $("mapSuggest");
    if (suggest) {
      suggest.addEventListener("mousedown", function (e) { e.preventDefault(); });
      suggest.addEventListener("click", function (e) {
        var target = e.target;
        while (target && target !== suggest && !target.getAttribute("data-suggest-index")) target = target.parentNode;
        if (!target || target === suggest) return;
        var idx = Number(target.getAttribute("data-suggest-index"));
        var item = isFinite(idx) ? currentSuggestions[idx] : null;
        if (item) selectSuggestion(item);
      });
    }
    var recenter = $("mapRecenter");
    if (recenter) recenter.addEventListener("click", function () { centerOnUser(true); });
    var italy = $("mapItaly");
    if (italy) italy.addEventListener("click", function () {
      if (!map) return;
      map.fitBounds(ITALY_BOUNDS, { padding: [12, 12] });
      setTimeout(updateMarkers, 60);
    });
    var routeCancel = $("mapRouteCancel");
    if (routeCancel) routeCancel.addEventListener("click", function () {
      clearRoute();
      if (selectedVenue) paintRouteIdle(selectedVenue);
      toast(mt("routeClosed"));
    });
    var catBtns = document.querySelectorAll("[data-mapcat]");
    for (var i = 0; i < catBtns.length; i++) {
      catBtns[i].addEventListener("click", function () {
        var next = this.getAttribute("data-mapcat") || "cinema";
        if (next === catFilter) return;
        catFilter = next;
        hideSuggestions();
        clearRoute();
        closeSheet();
        updateChips();
        updateMarkers();
        if (catFilter === "restaurant" && !foodLoading) queryFood(false);
      });
    }
    var radiusSel = $("mapRadius");
    if (radiusSel) {
      radiusSel.value = String(radius);
      radiusSel.addEventListener("change", function () {
        var val = parseInt(radiusSel.value, 10) || 10000;
        if (catFilter === "cinema") {
          cinemaRadius = val;
          updateMarkers();
          return;
        }
        radius = val;
        foodKey = "";
        queryFood(false);
        updateMarkers();
      });
    }
    var closeBtn = $("mapSheetClose");
    if (closeBtn) closeBtn.addEventListener("click", closeSheet);
    var sheet = $("mapSheet");
    if (sheet) attachSwipe(sheet);
  }

  function initMapDom() {
    if (map) return;
    var container = $("mapContainer");
    if (!container || !window.L) return;
    map = L.map(container, { zoomControl: false, minZoom: 4, preferCanvas: true })
      .setView([42.3, 12.4], 6);
    if (L.canvas) canvasRenderer = L.canvas({ padding: 0.5 });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    if (!cinemasSubscribed && window.CinemasData && typeof window.CinemasData.onChange === "function") {
      cinemasSubscribed = true;
      window.CinemasData.onChange(function () {
        if (!cinemasLoaded) return;
        syncCinemas();
      });
    }

    bindUiOnce();
    updateChips();
    updateZoomClass();
    map.on("moveend", onMapMove);
    map.on("zoomend", function () { updateZoomClass(); onMapMove(); });
    map.on("click", function () { if (selectedVenue) closeSheet(); });

    invalidateMap();
    loadCinemas();
    setTimeout(function () { centerOnUser(false); }, 250);
  }

  function invalidateMap() {
    if (!map) return;
    var run = function () { try { map.invalidateSize({ animate: false }); } catch (e) {} };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run); else setTimeout(run, 0);
    setTimeout(run, 120);
  }

  function init() {
    if (map) { invalidateMap(); return; }
    loadLeaflet(function () { setTimeout(initMapDom, 0); });
  }

  function open() {
    if (typeof lang !== "undefined" && (lang === "it" || lang === "en" || lang === "fr")) MAP_LANG = lang;
    if (!map) { init(); return; }
    invalidateMap();
    if (!userLoc && !searchLoc) centerOnUser(false);
    updateMarkers();
  }

  function openCinemaWithRoute(record, origin) {
    if (!record) return;
    var venue = fromCinemaRecord(record);
    if (!venue || !isFinite(venue.lat) || !isFinite(venue.lon)) return;
    var fallback = origin && isFinite(origin.lat) && isFinite(origin.lon) ? { lat: Number(origin.lat), lon: Number(origin.lon) } : null;
    var start = function () {
      if (!map) { setTimeout(start, 80); return; }
      catFilter = "cinema";
      updateChips();
      selectCinema(venue);
      setTimeout(function () { startRoute(venue, fallback); }, 550);
    };
    if (map) { start(); return; }
    init();
    var tries = 0;
    var iv = setInterval(function () {
      if (map) { clearInterval(iv); start(); }
      else if (++tries > 120) clearInterval(iv);
    }, 80);
  }

  function setMapLang(l) {
    if (l === "it" || l === "en" || l === "fr") MAP_LANG = l;
    updateChips();
    updateStatus();
    var sheet = $("mapSheet");
    if (sheet && !sheet.hidden && selectedVenue) {
      var wasActive = routeActive;
      var pts = lastRoutePoints; var res = lastRouteRes; var fb = lastRouteFallback;
      showVenueSheet(selectedVenue, { noPan: true });
      if (wasActive && pts && res) {
        drawRoute(pts, fb);
        paintRouteResult(res, fb);
        lastRoutePoints = pts; lastRouteRes = res; lastRouteFallback = fb;
        routeActive = true;
      } else {
        paintRouteIdle(selectedVenue);
      }
    }
  }

  window.VerveMap = {
    init: init,
    open: open,
    setLang: setMapLang,
    getMap: function () { return map; },
    getUserLoc: function () { return userLoc ? { lat: userLoc.lat, lon: userLoc.lon } : null; },
    getOpenInfo: function (h) { return getOpenInfo(h); },
    openCinemaWithRoute: openCinemaWithRoute
  };
})();
