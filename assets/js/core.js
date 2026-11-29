/* Reportly - report core: formatting, CSV parsing, quick-win analysis, the SVG
   chart, the report sheet and the standalone interactive HTML export.
   Pure functions; no storage, no network. */
window.REPORTLY = window.REPORTLY || {};
(function (ns) {
  "use strict";

  var D = ns.data;
  var MONTHS = D.MONTH_KEYS;

  /* ---------------- languages ---------------- */

  var LANGS = ["en", "es", "de", "fr"];
  var LOCALES = { en: "en-US", es: "es-ES", de: "de-DE", fr: "fr-FR" };
  var LANG_LABELS = { en: "English", es: "Espa\u00f1ol", de: "Deutsch", fr: "Fran\u00e7ais" };

  var MONTHS_LOCAL = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    de: ["Januar", "Februar", "M\u00e4rz", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    fr: ["janvier", "f\u00e9vrier", "mars", "avril", "mai", "juin", "juillet", "ao\u00fbt", "septembre", "octobre", "novembre", "d\u00e9cembre"]
  };
  var MONTHS_SHORT_LOCAL = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
    de: ["Jan", "Feb", "M\u00e4r", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
    fr: ["janv.", "f\u00e9vr.", "mars", "avr.", "mai", "juin", "juil.", "ao\u00fbt", "sept.", "oct.", "nov.", "d\u00e9c."]
  };

  var TEXT = {
    en: {
      kind: "Monthly SEO performance report",
      clicks: "Clicks",
      impressions: "Impressions",
      ctr: "Avg. CTR",
      position: "Avg. position",
      chartTitle: "Organic search performance",
      trend: "{n}-month trend \u00b7 {source}",
      clicksThisMonth: "clicks this month",
      noteTitle: "What happened this month",
      noteEmpty: "No commentary for this month yet. The summary writes itself once a CSV is imported, and you can edit it.",
      quickTitle: "Quick wins: keywords within reach of page one",
      quickLede: "Ranked 4\u201315, ordered by impressions",
      quickEmpty: "No keyword sits between positions 4 and 15 in this export yet.",
      quickMetric: "#{pos} \u00b7 {impr} impr. \u00b7 {clicks} clicks",
      tableQueries: "Top queries",
      tablePages: "Top pages",
      colQuery: "Query",
      colPage: "Page",
      colClicks: "Clicks",
      colImpr: "Impr.",
      colCtr: "CTR",
      colPos: "Avg. pos.",
      colDelta: "\u0394 clicks",
      preparedBy: "Prepared by {agency}",
      confidential: "Confidential",
      firstMonth: "First month",
      vs: "vs {month}",
      noChange: "No change",
      sourceCsv: "Search Console CSV",
      sourcePreset: "Sample data (synthetic)",
      summaryMonth: "{month} closed with {clicks} clicks{sentence2}, on {impr} impressions at {ctr} CTR and an average position of {pos}.",
      upOn: ", up {pct} on {prev}",
      downOn: ", down {pct} on {prev}",
      flatOn: ", flat on {prev}",
      firstSentence: "First month of Search Console data: {clicks} clicks from {impr} impressions at {ctr} CTR and an average position of {pos}.",
      winsSentence: " {n} keywords sit between positions 4 and 15 with impressions to grow \u2014 {first} at #{pos} with {impr} impressions leads the list.",
      imprWord: "impressions"
    },
    es: {
      kind: "Informe mensual de rendimiento SEO",
      clicks: "Clics",
      impressions: "Impresiones",
      ctr: "CTR medio",
      position: "Posici\u00f3n media",
      chartTitle: "Rendimiento en b\u00fasqueda org\u00e1nica",
      trend: "Tendencia de {n} meses \u00b7 {source}",
      clicksThisMonth: "clics este mes",
      noteTitle: "Qu\u00e9 pas\u00f3 este mes",
      noteEmpty: "Todav\u00eda no hay comentario para este mes. El resumen se escribe solo al importar un CSV y puedes editarlo.",
      quickTitle: "Oportunidades: palabras clave a un paso de la primera p\u00e1gina",
      quickLede: "Entre las posiciones 4 y 15, ordenadas por impresiones",
      quickEmpty: "Ninguna palabra clave est\u00e1 entre las posiciones 4 y 15 en esta exportaci\u00f3n.",
      quickMetric: "#{pos} \u00b7 {impr} impr. \u00b7 {clicks} clics",
      tableQueries: "Consultas principales",
      tablePages: "P\u00e1ginas principales",
      colQuery: "Consulta",
      colPage: "P\u00e1gina",
      colClicks: "Clics",
      colImpr: "Impr.",
      colCtr: "CTR",
      colPos: "Pos. media",
      colDelta: "\u0394 clics",
      preparedBy: "Preparado por {agency}",
      confidential: "Confidencial",
      firstMonth: "Primer mes",
      vs: "vs {month}",
      noChange: "Sin cambios",
      sourceCsv: "CSV de Search Console",
      sourcePreset: "Datos de ejemplo (sint\u00e9ticos)",
      summaryMonth: "{month} cerr\u00f3 con {clicks} clics{sentence2}, {impr} impresiones, un CTR del {ctr} y una posici\u00f3n media de {pos}.",
      upOn: ", un {pct} m\u00e1s que en {prev}",
      downOn: ", un {pct} menos que en {prev}",
      flatOn: ", igual que en {prev}",
      firstSentence: "Primer mes de datos de Search Console: {clicks} clics de {impr} impresiones, un CTR del {ctr} y una posici\u00f3n media de {pos}.",
      winsSentence: " {n} palabras clave est\u00e1n entre las posiciones 4 y 15 con impresiones para crecer: {first} en el puesto {pos} con {impr} impresiones encabeza la lista.",
      imprWord: "impresiones"
    },
    de: {
      kind: "Monatlicher SEO-Performance-Bericht",
      clicks: "Klicks",
      impressions: "Impressionen",
      ctr: "Durchschn. CTR",
      position: "Durchschn. Position",
      chartTitle: "Organische Suchleistung",
      trend: "{n}-Monats-Trend \u00b7 {source}",
      clicksThisMonth: "Klicks in diesem Monat",
      noteTitle: "Was diesen Monat passiert ist",
      noteEmpty: "F\u00fcr diesen Monat gibt es noch keinen Kommentar. Die Zusammenfassung entsteht beim CSV-Import automatisch und l\u00e4sst sich bearbeiten.",
      quickTitle: "Quick Wins: Keywords kurz vor Seite eins",
      quickLede: "Positionen 4\u201315, nach Impressionen sortiert",
      quickEmpty: "In diesem Export liegt noch kein Keyword zwischen Position 4 und 15.",
      quickMetric: "Platz {pos} \u00b7 {impr} Impr. \u00b7 {clicks} Klicks",
      tableQueries: "Top-Suchanfragen",
      tablePages: "Top-Seiten",
      colQuery: "Suchanfrage",
      colPage: "Seite",
      colClicks: "Klicks",
      colImpr: "Impr.",
      colCtr: "CTR",
      colPos: "Durchschn. Pos.",
      colDelta: "\u0394 Klicks",
      preparedBy: "Erstellt von {agency}",
      confidential: "Vertraulich",
      firstMonth: "Erster Monat",
      vs: "gg\u00fc. {month}",
      noChange: "Keine Ver\u00e4nderung",
      sourceCsv: "Search-Console-CSV",
      sourcePreset: "Beispieldaten (synthetisch)",
      summaryMonth: "{month} endete mit {clicks} Klicks{sentence2}, {impr} Impressionen, {ctr} CTR und einer durchschnittlichen Position von {pos}.",
      upOn: ", {pct} mehr als im {prev}",
      downOn: ", {pct} weniger als im {prev}",
      flatOn: ", unver\u00e4ndert gegen\u00fcber {prev}",
      firstSentence: "Erster Monat mit Search-Console-Daten: {clicks} Klicks aus {impr} Impressionen, {ctr} CTR und eine durchschnittliche Position von {pos}.",
      winsSentence: " {n} Keywords liegen zwischen Position 4 und 15 und haben Impressionen zum Wachsen \u2014 {first} auf Platz {pos} mit {impr} Impressionen f\u00fchrt die Liste an.",
      imprWord: "Impressionen"
    },
    fr: {
      kind: "Rapport mensuel de performance SEO",
      clicks: "Clics",
      impressions: "Impressions",
      ctr: "CTR moyen",
      position: "Position moyenne",
      chartTitle: "Performance en recherche organique",
      trend: "Tendance sur {n} mois \u00b7 {source}",
      clicksThisMonth: "clics ce mois-ci",
      noteTitle: "Ce qui s'est pass\u00e9 ce mois-ci",
      noteEmpty: "Pas encore de commentaire pour ce mois. Le r\u00e9sum\u00e9 s'\u00e9crit tout seul d\u00e8s qu'un CSV est import\u00e9, et reste modifiable.",
      quickTitle: "Opportunit\u00e9s : mots-cl\u00e9s \u00e0 port\u00e9e de la premi\u00e8re page",
      quickLede: "Positions 4 \u00e0 15, class\u00e9es par impressions",
      quickEmpty: "Aucun mot-cl\u00e9 ne se situe entre les positions 4 et 15 dans cet export.",
      quickMetric: "#{pos} \u00b7 {impr} impr. \u00b7 {clicks} clics",
      tableQueries: "Requ\u00eates principales",
      tablePages: "Pages principales",
      colQuery: "Requ\u00eate",
      colPage: "Page",
      colClicks: "Clics",
      colImpr: "Impr.",
      colCtr: "CTR",
      colPos: "Pos. moy.",
      colDelta: "\u0394 clics",
      preparedBy: "Pr\u00e9par\u00e9 par {agency}",
      confidential: "Confidentiel",
      firstMonth: "Premier mois",
      vs: "vs {month}",
      noChange: "Aucun changement",
      sourceCsv: "CSV Search Console",
      sourcePreset: "Donn\u00e9es d'exemple (synth\u00e9tiques)",
      summaryMonth: "{month} s'est termin\u00e9 avec {clicks} clics{sentence2}, {impr} impressions, un CTR de {ctr} et une position moyenne de {pos}.",
      upOn: ", soit {pct} de plus qu'en {prev}",
      downOn: ", soit {pct} de moins qu'en {prev}",
      flatOn: ", stable par rapport \u00e0 {prev}",
      firstSentence: "Premier mois de donn\u00e9es Search Console : {clicks} clics pour {impr} impressions, un CTR de {ctr} et une position moyenne de {pos}.",
      winsSentence: " {n} mots-cl\u00e9s se situent entre les positions 4 et 15 avec des impressions \u00e0 exploiter : {first} en position {pos} avec {impr} impressions ouvre la liste.",
      imprWord: "impressions"
    }
  };

  function lang(value) {
    return LANGS.indexOf(value) >= 0 ? value : "en";
  }

  function t(language) {
    return TEXT[lang(language)];
  }

  function fill(template, vars) {
    return String(template || "").replace(/\{(\w+)\}/g, function (m, key) {
      return vars[key] == null ? "" : String(vars[key]);
    });
  }

  /* ---------------- formatting ---------------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function nf(language, options) {
    try {
      return new Intl.NumberFormat(LOCALES[lang(language)], options || {});
    } catch (err) {
      return new Intl.NumberFormat("en-US", options || {});
    }
  }

  function fmtInt(n, language) { return nf(language, { maximumFractionDigits: 0 }).format(Math.round(n || 0)); }

  function fmtImp(n, language) {
    n = n || 0;
    if (n >= 10000) {
      var k = n / 1000;
      return (k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")) + "k";
    }
    return fmtInt(n, language);
  }

  function fmtCtr(n, language) {
    try {
      return nf(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0) + "%";
    } catch (err) {
      return (n || 0).toFixed(2) + "%";
    }
  }

  function fmtPct(n, language) {
    return nf(language, { style: "percent", maximumFractionDigits: 1 }).format((n || 0) / 100);
  }

  function fmtPos(n, language) {
    if (!n) return "\u2013";
    return nf(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(n));
  }

  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "A";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function slug(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "client";
  }

  function normalizeHex(value) {
    var v = String(value || "").trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(v)) v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
    if (!/^[0-9a-fA-F]{6}$/.test(v)) return null;
    return "#" + v.toLowerCase();
  }

  function hexToRgb(hex) {
    var h = String(hex || "#000").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    if (!isFinite(num)) num = 0;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function softColor(hex) {
    var c = hexToRgb(hex);
    var mix = function (v) { return Math.round(v + (255 - v) * 0.92); };
    return "rgb(" + mix(c.r) + "," + mix(c.g) + "," + mix(c.b) + ")";
  }

  function readableOn(hex) {
    var c = hexToRgb(hex);
    var lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
    return lum > 0.68 ? "#0b1220" : "#ffffff";
  }

  function prevMonthKey(key) {
    var p = D.parseKey(key);
    if (!p) return null;
    var y = p.m === 1 ? p.y - 1 : p.y;
    var m = p.m === 1 ? 12 : p.m - 1;
    return y + "-" + D.pad(m);
  }

  function monthLabel(key, language) {
    var p = D.parseKey(key);
    if (!p) return "";
    var names = MONTHS_LOCAL[lang(language)] || MONTHS_LOCAL.en;
    return names[p.m - 1] + " " + p.y;
  }

  function monthShort(key, language) {
    var p = D.parseKey(key);
    if (!p) return "";
    var names = MONTHS_SHORT_LOCAL[lang(language)] || MONTHS_SHORT_LOCAL.en;
    return names[p.m - 1];
  }

  function niceCeil(value) {
    if (!value || value <= 0) return 1;
    var exp = Math.pow(10, Math.floor(Math.log10(value)));
    var steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) {
      var candidate = steps[i] * exp;
      if (value <= candidate) return candidate;
    }
    return 10 * exp;
  }

  /* ---------------- CSV parsing ---------------- */

  function num(value) {
    var n = Number(String(value == null ? "" : value).replace(/[%\s,\u00a0]/g, ""));
    return isFinite(n) ? n : 0;
  }

  function detectDelimiter(text) {
    var first = text.split(/\r?\n/).find(function (line) { return line.trim().length > 0; });
    if (!first) return ",";
    var counts = { ",": 0, "\t": 0, ";": 0 };
    Object.keys(counts).forEach(function (d) {
      counts[d] = first.split(d).length - 1;
    });
    return Object.keys(counts).reduce(function (a, b) { return counts[b] > counts[a] ? b : a; }, ",");
  }

  function parseRows(text, delimiter) {
    var rows = [];
    var row = [];
    var field = "";
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else quoted = false;
        } else field += c;
      } else if (c === '"') {
        quoted = true;
      } else if (c === delimiter) {
        row.push(field); field = "";
      } else if (c === "\n") {
        row.push(field); rows.push(row); row = []; field = "";
      } else if (c !== "\r") {
        field += c;
      }
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  /* Accepts a Google Search Console CSV export (Queries or Pages) and returns
     the totals plus a row list sorted by clicks. Throws with a readable message
     when the file is not a Search Console export. */
  function parseCsv(text, name) {
    var clean = String(text || "").replace(/^\uFEFF/, "");
    var delimiter = detectDelimiter(clean);
    var rows = parseRows(clean, delimiter);
    if (!rows.length) throw new Error("That file is empty.");

    var headerIndex = -1;
    var map = null;
    for (var r = 0; r < Math.min(rows.length, 6) && headerIndex < 0; r++) {
      var cells = rows[r].map(function (c) { return String(c).trim().toLowerCase(); });
      if (cells.some(function (c) { return /^(clicks|click)$/.test(c); })) {
        headerIndex = r;
        map = { label: -1, clicks: -1, impressions: -1, ctr: -1, position: -1 };
        cells.forEach(function (c, i) {
          if (/^(clicks|click)$/.test(c)) map.clicks = i;
          else if (/^(impressions|impression)$/.test(c)) map.impressions = i;
          else if (/^(ctr|click through rate|click-through rate)$/.test(c)) map.ctr = i;
          else if (/^(position|average position|avg\.? position|avg position)$/.test(c)) map.position = i;
          else if (/^(top queries|top pages|queries|query|search query|pages|page|landing page)$/.test(c)) map.label = i;
        });
      }
    }

    if (!map || map.clicks < 0) {
      throw new Error("No Clicks column found. In Search Console: Performance > Export > CSV.");
    }
    if (map.label < 0) {
      map.label = rows[headerIndex].findIndex(function (_, i) {
        return i !== map.clicks && i !== map.impressions && i !== map.ctr && i !== map.position;
      });
    }

    var header = rows[headerIndex].map(function (c) { return String(c).trim().toLowerCase(); });
    var kind = header.some(function (c) { return /^(top pages|pages|page|landing page)$/.test(c); }) ? "pages" : "queries";
    var merged = new Map();
    var totalClicks = 0;
    var totalImpressions = 0;
    var positionWeight = 0;
    var counted = 0;

    for (var i = headerIndex + 1; i < rows.length; i++) {
      var cells2 = rows[i];
      if (!cells2 || !cells2.length) continue;
      var label = String(cells2[map.label] == null ? "" : cells2[map.label]).trim();
      if (!label) continue;
      if (map.clicks >= cells2.length) continue;
      var clicks = num(cells2[map.clicks]);
      var impressions = map.impressions >= 0 ? num(cells2[map.impressions]) : 0;
      if (!impressions && map.ctr >= 0) {
        var rawCtr = num(cells2[map.ctr]);
        var rate = String(cells2[map.ctr]).indexOf("%") >= 0 || rawCtr > 1 ? rawCtr / 100 : rawCtr;
        if (rate > 0) impressions = Math.round(clicks / rate);
      }
      if (!clicks && !impressions) continue;
      var position = map.position >= 0 ? num(cells2[map.position]) : 0;

      var existing = merged.get(label);
      if (existing) {
        existing.clicks += clicks;
        existing.impressions += impressions;
        existing.positions += position * (impressions || 1);
        existing.weight += impressions || 1;
      } else {
        merged.set(label, { label: label, clicks: clicks, impressions: impressions, positions: position * (impressions || 1), weight: impressions || 1 });
      }
      totalClicks += clicks;
      totalImpressions += impressions;
      if (position > 0) { positionWeight += position * (impressions || 1); counted += impressions || 1; }
    }

    var list = Array.from(merged.values()).map(function (row) {
      return {
        label: row.label,
        clicks: row.clicks,
        impressions: row.impressions,
        ctr: row.impressions ? +((row.clicks / row.impressions) * 100).toFixed(2) : 0,
        position: row.weight ? +(row.positions / row.weight).toFixed(1) : 0
      };
    }).sort(function (a, b) { return b.clicks - a.clicks; });

    if (!list.length) throw new Error("No rows with clicks or impressions in that file.");

    return {
      name: name,
      kind: kind,
      rows: list.length,
      list: list,
      totals: {
        clicks: totalClicks,
        impressions: totalImpressions,
        ctr: totalImpressions ? +((totalClicks / totalImpressions) * 100).toFixed(2) : 0,
        position: counted ? +(positionWeight / counted).toFixed(1) : 0
      }
    };
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("That file could not be read.")); };
      reader.readAsText(file);
    });
  }

  /* ---------------- data sources ---------------- */

  function preset(id) { return D.presets[id] || null; }

  function presetSeries(id) {
    var p = preset(id) || D.presets.plumbing;
    return p.series.map(function (d) { return Object.assign({}, d); });
  }

  function presetTables(id) {
    var p = preset(id) || D.presets.plumbing;
    var base = p.series[MONTHS.indexOf("2026-10")];
    return {
      key: "2026-10",
      clicks: base.clicks,
      position: base.position,
      queries: p.queries.map(function (r) { return Object.assign({}, r); }),
      pages: p.pages.map(function (r) { return Object.assign({}, r); })
    };
  }

  /* A CSV client keeps one dataset per export type, so a Queries file and a
     Pages file live side by side in the same report. Older workspaces stored a
     single `current` / `previous` pair; store.js migrates those on load. */
  function csvSets(client) {
    var source = (client && client.source) || {};
    var sets = source.sets || {};
    var prev = source.prev || {};
    return {
      queries: sets.queries || null,
      pages: sets.pages || null,
      prevQueries: prev.queries || null,
      prevPages: prev.pages || null
    };
  }

  function hasCsv(client) {
    var s = csvSets(client);
    return !!(s.queries || s.pages);
  }

  function primaryCsv(client) {
    var s = csvSets(client);
    return s.queries || s.pages || null;
  }

  function sourceKind(client) {
    return client && client.source && client.source.kind === "csv" && hasCsv(client) ? "csv" : "preset";
  }

  function sourceLabel(client, language) {
    var txt = t(language);
    return sourceKind(client) === "csv" ? txt.sourceCsv : txt.sourcePreset;
  }

  function sourceSeries(client) {
    if (sourceKind(client) === "csv") {
      var cur = primaryCsv(client);
      if (!cur) return [];
      var series = [{ key: client.month, clicks: cur.totals.clicks, impressions: cur.totals.impressions, ctr: cur.totals.ctr, position: cur.totals.position }];
      var sets = csvSets(client);
      var prev = cur.kind === "queries" ? sets.prevQueries : sets.prevPages;
      if (prev) {
        series.unshift({ key: prevMonthKey(client.month), clicks: prev.totals.clicks, impressions: prev.totals.impressions, ctr: prev.totals.ctr, position: prev.totals.position });
      }
      return series;
    }
    return presetSeries(client.source && client.source.presetId);
  }

  function visibleSeries(client) {
    var series = sourceSeries(client);
    if (sourceKind(client) === "csv") return series;
    var index = -1;
    series.forEach(function (d, i) { if (d.key === client.month) index = i; });
    if (index < 0) index = series.length - 1;
    return series.slice(Math.max(0, index - 5), index + 1);
  }

  function withDelta(rows, prevRows) {
    if (!prevRows || !prevRows.length) {
      return rows.map(function (r) { return Object.assign({}, r, { delta: null }); });
    }
    var prevMap = new Map();
    prevRows.forEach(function (r) { prevMap.set(r.label, r.clicks); });
    return rows.map(function (r) {
      return Object.assign({}, r, { delta: prevMap.has(r.label) ? r.clicks - prevMap.get(r.label) : null });
    });
  }

  /* The whole report reads from here: the current month's rows for both export
     types (full lists, so quick wins can look past the visible table) and the
     previous month's rows for the deltas. */
  function viewData(client) {
    var series = visibleSeries(client);
    var cur = series.length ? series[series.length - 1] : null;
    var prev = series.length > 1 ? series[series.length - 2] : null;
    var data = { cur: cur, prev: prev, queries: [], pages: [], prevQueries: [], prevPages: [], kind: sourceKind(client) };

    if (!cur) return data;

    if (data.kind === "csv") {
      var sets = csvSets(client);
      data.queries = sets.queries ? sets.queries.list.slice() : [];
      data.pages = sets.pages ? sets.pages.list.slice() : [];
      data.prevQueries = sets.prevQueries ? sets.prevQueries.list : [];
      data.prevPages = sets.prevPages ? sets.prevPages.list : [];
      return data;
    }

    var base = presetTables(client.source && client.source.presetId);
    var factor = base.clicks ? cur.clicks / base.clicks : 1;
    var prevFactor = prev && base.clicks ? prev.clicks / base.clicks : null;
    var shift = cur.position - base.position;

    var scale = function (rows) {
      return rows.map(function (r) {
        var clicks = Math.max(0, Math.round(r.clicks * factor));
        var impressions = Math.max(clicks, Math.round(r.impressions * factor));
        return {
          label: r.label,
          clicks: clicks,
          impressions: impressions,
          ctr: impressions ? +((clicks / impressions) * 100).toFixed(2) : 0,
          position: Math.max(1, +(r.position + shift).toFixed(1))
        };
      });
    };
    data.queries = scale(base.queries);
    data.pages = scale(base.pages);
    if (prevFactor != null) {
      data.prevQueries = base.queries.map(function (r) { return { label: r.label, clicks: Math.round(r.clicks * prevFactor) }; });
      data.prevPages = base.pages.map(function (r) { return { label: r.label, clicks: Math.round(r.clicks * prevFactor) }; });
    }
    return data;
  }

  function tablesForView(client) {
    var v = viewData(client);
    /* When both exports are in, the page has to carry two tables, the summary,
       the quick wins and the chart on one A4 sheet: five rows each. A single
       export gets the longer list. */
    var both = v.queries.length && v.pages.length;
    var queries = withDelta(v.queries.slice(0, both ? 5 : 8), v.prevQueries);
    var pages = withDelta(v.pages.slice(0, both ? 4 : 6), v.prevPages);
    return { queries: queries, pages: pages };
  }

  function sampleRows(client) {
    var v = viewData(client);
    if (v.pages.length) return { rows: v.pages.slice(0, 6), kind: "pages" };
    return { rows: v.queries.slice(0, 8), kind: "queries" };
  }

  /* ---------------- quick wins ---------------- */

  /* Keywords sitting on page one's doorstep: average position 4-15 with real
     impressions. Everything here is read from the export; nothing is estimated. */
  function quickWins(client, limit) {
    var v = viewData(client);
    var source = v.queries.length ? v.queries : v.pages;
    var sourcePrev = v.queries.length ? v.prevQueries : v.prevPages;
    var rows = source.filter(function (r) {
      return r.position >= 4 && r.position <= 15 && r.impressions > 0;
    }).sort(function (a, b) {
      if (b.impressions !== a.impressions) return b.impressions - a.impressions;
      return a.position - b.position;
    }).slice(0, limit || 5);
    return withDelta(rows, sourcePrev);
  }

  /* ---------------- automatic commentary ---------------- */

  /* Two or three client-readable sentences from the imported numbers. Only
     measured values are used: no forecast, no invented traffic. */
  function autoComment(client, language) {
    var txt = t(language);
    var v = viewData(client);
    if (!v.cur) return "";
    var cur = v.cur;
    var prev = v.prev;
    var sentences = [];

    if (prev) {
      var pct = prev.clicks ? ((cur.clicks - prev.clicks) / prev.clicks) * 100 : 0;
      var words = Math.abs(pct) < 0.05 ? txt.flatOn : (pct > 0 ? txt.upOn : txt.downOn);
      var cmp = fill(words, { pct: fmtPct(Math.abs(pct), language), prev: monthLabel(prev.key, language) });
      sentences.push(fill(txt.summaryMonth, {
        month: monthLabel(cur.key, language),
        clicks: fmtInt(cur.clicks, language),
        sentence2: cmp,
        impr: fmtImp(cur.impressions, language),
        ctr: fmtCtr(cur.ctr, language),
        pos: fmtPos(cur.position, language)
      }));
    } else {
      sentences.push(fill(txt.firstSentence, {
        clicks: fmtInt(cur.clicks, language),
        impr: fmtImp(cur.impressions, language),
        ctr: fmtCtr(cur.ctr, language),
        pos: fmtPos(cur.position, language)
      }));
    }

    var wins = quickWins(client, 3);
    if (wins.length) {
      sentences.push(fill(txt.winsSentence, {
        n: wins.length,
        first: "\u201c" + wins[0].label + "\u201d",
        pos: fmtPos(wins[0].position, language),
        impr: fmtImp(wins[0].impressions, language)
      }));
    }
    return sentences.join("").trim();
  }

  /* ---------------- report sheet ---------------- */

  function arrow(direction) {
    if (direction === "up") return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 8.2V1.8M1.8 5L5 1.8 8.2 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (direction === "down") return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 1.8v6.4M1.8 5L5 8.2 8.2 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  function deltaBadge(kind, cur, prev, prevLabel, language) {
    var txt = t(language);
    if (prev == null || !isFinite(prev)) {
      return '<span class="rep__delta flat">' + arrow("flat") + esc(txt.firstMonth) + "</span>";
    }
    var vs = "<small>" + fill(txt.vs, { month: esc(prevLabel) }) + "</small>";
    if (kind === "position") {
      var diff = cur - prev;
      var better = diff < -0.05;
      var worse = diff > 0.05;
      if (!better && !worse) {
        return '<span class="rep__delta flat">' + arrow("flat") + esc(txt.noChange) + " " + vs + "</span>";
      }
      return '<span class="rep__delta ' + (better ? "up" : "down") + '">' + arrow(better ? "down" : "up") +
        fmtPos(Math.abs(diff), language) + " " + vs + "</span>";
    }
    if (kind === "ctr") {
      var pts = cur - prev;
      var cls = pts > 0.005 ? "up" : pts < -0.005 ? "down" : "flat";
      var numPts = nf(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(pts));
      return '<span class="rep__delta ' + cls + '">' + arrow(pts > 0 ? "up" : pts < 0 ? "down" : "flat") +
        (pts >= 0 ? "+" : "\u2212") + numPts + " " + vs + "</span>";
    }
    var pct = prev ? ((cur - prev) / prev) * 100 : 0;
    var cls2 = pct > 0.05 ? "up" : pct < -0.05 ? "down" : "flat";
    return '<span class="rep__delta ' + cls2 + '">' + arrow(pct > 0 ? "up" : pct < 0 ? "down" : "flat") +
      (pct >= 0 ? "+" : "\u2212") + fmtPct(Math.abs(pct), language) + " " + vs + "</span>";
  }

  function chartHtml(series, options) {
    options = options || {};
    var language = options.lang;
    var color = normalizeHex(options.color) || "#1f5b4a";
    if (!series.length) return '<div class="chart__empty">No data yet.</div>';
    var W = 600;
    var H = options.height || 200;
    var padX = 12;
    var padTop = 14;
    var padBottom = 12;
    var innerW = W - padX * 2;
    var innerH = H - padTop - padBottom;

    var maxClicks = Math.max.apply(null, series.map(function (d) { return d.clicks; }));
    var topClicks = niceCeil(maxClicks);

    var x = function (i) {
      if (series.length === 1) return W / 2;
      return padX + (innerW * i) / (series.length - 1);
    };
    var yC = function (v) { return padTop + innerH * (1 - v / topClicks); };

    var clickPts = series.map(function (d, i) { return [x(i), yC(d.clicks)]; });

    function smooth(pts) {
      if (pts.length === 1) return "";
      var d = "M" + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[i - 1] || pts[i];
        var p1 = pts[i];
        var p2 = pts[i + 1];
        var p3 = pts[i + 2] || p2;
        var c1x = p1[0] + (p2[0] - p0[0]) / 6;
        var c1y = p1[1] + (p2[1] - p0[1]) / 6;
        var c2x = p2[0] - (p3[0] - p1[0]) / 6;
        var c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += " C" + c1x.toFixed(1) + "," + c1y.toFixed(1) + " " + c2x.toFixed(1) + "," + c2y.toFixed(1) + " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
      }
      return d;
    }

    var linePath = smooth(clickPts);
    var areaPath = "";
    if (clickPts.length > 1) {
      areaPath = linePath + " L" + clickPts[clickPts.length - 1][0].toFixed(1) + "," + (H - padBottom) +
        " L" + clickPts[0][0].toFixed(1) + "," + (H - padBottom) + " Z";
    }

    var grid = "";
    for (var g = 0; g <= 2; g++) {
      var gy = padTop + (innerH * g) / 2;
      grid += '<line x1="' + padX + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padX) + '" y2="' + gy.toFixed(1) + '" stroke="#eef0f5" stroke-width="1"/>';
    }

    var hits = series.map(function (d, i) {
      return '<g><circle cx="' + clickPts[i][0].toFixed(1) + '" cy="' + clickPts[i][1].toFixed(1) + '" r="10" fill="transparent">' +
        "<title>" + esc(monthLabel(d.key, language)) + ": " + fmtInt(d.clicks, language) + " clicks, " + fmtInt(d.impressions, language) + " impressions</title></circle>" +
        '<circle cx="' + clickPts[i][0].toFixed(1) + '" cy="' + clickPts[i][1].toFixed(1) + '" r="' + (i === series.length - 1 ? 4 : 2.8) + '" fill="' + color + '" stroke="#ffffff" stroke-width="1.6"/></g>';
    }).join("");

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Clicks for the last ' + series.length + ' months">' +
      grid +
      '<defs><linearGradient id="repArea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.20"/>' +
      '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.015"/></linearGradient></defs>' +
      (areaPath ? '<path d="' + areaPath + '" fill="url(#repArea)"/>' : "") +
      (linePath ? '<path d="' + linePath + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' : "") +
      hits +
      (series.length === 1 ? '<circle cx="' + clickPts[0][0].toFixed(1) + '" cy="' + clickPts[0][1].toFixed(1) + '" r="4" fill="' + color + '" stroke="#fff" stroke-width="1.6"/>' : "") +
      "</svg>";

    var xLabels = series.map(function (d) { return "<span>" + esc(monthShort(d.key, language)) + "</span>"; }).join("");

    return '<div class="chart">' +
      '<div class="chart__y chart__y--l"><span>' + fmtImp(topClicks, language) + '</span><span>' + fmtImp(topClicks / 2, language) + '</span><span>0</span></div>' +
      '<div class="chart__plot">' + svg + '</div>' +
      '<div class="chart__y chart__y--r" aria-hidden="true"></div>' +
      "</div>" +
      '<div class="chart__x">' + xLabels + "</div>";
  }

  function tableHtml(title, firstHeader, rows, language) {
    var txt = t(language);
    if (!rows.length) return "";
    var body = rows.map(function (r) {
      var deltaClass = r.delta == null ? "none" : r.delta > 0 ? "up" : r.delta < 0 ? "down" : "none";
      var deltaText = r.delta == null ? "\u2013" : (r.delta > 0 ? "+" : "\u2212") + fmtInt(Math.abs(r.delta), language);
      return "<tr>" +
        '<td title="' + esc(r.label) + '">' + esc(r.label) + "</td>" +
        "<td>" + fmtInt(r.clicks, language) + "</td>" +
        "<td>" + fmtImp(r.impressions, language) + "</td>" +
        "<td>" + fmtCtr(r.ctr, language) + "</td>" +
        '<td class="pos">' + fmtPos(r.position, language) + "</td>" +
        '<td class="d ' + deltaClass + '">' + deltaText + "</td>" +
        "</tr>";
    }).join("");
    return '<section class="rep__table">' +
      "<h3>" + esc(title) + "</h3>" +
      "<table><thead><tr>" +
      '<th scope="col">' + esc(firstHeader) + "</th>" +
      '<th scope="col">' + esc(txt.colClicks) + '</th><th scope="col">' + esc(txt.colImpr) + '</th><th scope="col">' + esc(txt.colCtr) + '</th><th scope="col">' + esc(txt.colPos) + '</th><th scope="col">' + esc(txt.colDelta) + "</th>" +
      "</tr></thead><tbody>" + body + "</tbody></table></section>";
  }

  function quickWinsHtml(client, language) {
    var txt = t(language);
    var wins = quickWins(client, 5);
    if (!wins.length) {
      return '<section class="rep__quick rep__quick--empty">' +
        '<div class="rep__quick-head"><h3>' + esc(txt.quickTitle) + "</h3><p>" + esc(txt.quickLede) + "</p></div>" +
        '<p class="rep__quick-none">' + esc(txt.quickEmpty) + "</p></section>";
    }
    var items = wins.map(function (row) {
      return '<li><span class="rep__quick-q" title="' + esc(row.label) + '">' + esc(row.label) + "</span>" +
        '<span class="rep__quick-m">' + esc(fill(txt.quickMetric, {
          pos: fmtPos(row.position, language),
          impr: fmtImp(row.impressions, language),
          clicks: fmtInt(row.clicks, language)
        })) + "</span></li>";
    }).join("");
    return '<section class="rep__quick">' +
      '<div class="rep__quick-head"><h3>' + esc(txt.quickTitle) + "</h3><p>" + esc(txt.quickLede) + "</p></div>" +
      '<ol class="rep__quick-list">' + items + "</ol></section>";
  }

  function reportId(client, month) {
    return "RPT-" + String(month || "").replace("-", "") + "-" + initials(client.name);
  }

  function signature(client) {
    var agency = String(client.agency || "").trim() || "Your Agency";
    return [String(client.contact || "").trim(), String(client.site || "").trim()].filter(Boolean);
  }

  function reportHtml(client, options) {
    options = options || {};
    var language = lang(options.lang || client.lang);
    var txt = t(language);
    var series = visibleSeries(client);
    if (!series.length) {
      return '<div class="rep-empty"><p>No data yet.</p><p>Pick a sample client or upload a Search Console CSV to build the first report.</p></div>';
    }
    var cur = series[series.length - 1];
    var prev = series.length > 1 ? series[series.length - 2] : null;
    var prevLabel = prev ? monthShort(prev.key, language) : "";
    var period = monthLabel(cur.key, language) || "\u2014";
    var tables = tablesForView(client);
    var agency = String(client.agency || "").trim() || "Your Agency";
    var name = String(client.name || "").trim() || "Client name";
    var color = normalizeHex(client.color) || "#1f5b4a";
    var comment = ((client.comments || {})[client.month] || "").trim();
    var label = sourceLabel(client, language);

    var logo = client.logo
      ? '<span class="rep__logo rep__logo--img"><img src="' + esc(client.logo) + '" alt="' + esc(agency) + ' logo"></span>'
      : '<span class="rep__logo" style="background:' + esc(color) + ";color:" + readableOn(color) + '">' + esc(initials(agency)) + "</span>";

    var kpis = [
      { label: txt.clicks, value: fmtInt(cur.clicks, language), badge: deltaBadge("count", cur.clicks, prev ? prev.clicks : null, prevLabel, language) },
      { label: txt.impressions, value: fmtImp(cur.impressions, language), badge: deltaBadge("count", cur.impressions, prev ? prev.impressions : null, prevLabel, language) },
      { label: txt.ctr, value: fmtCtr(cur.ctr, language), badge: deltaBadge("ctr", cur.ctr, prev ? prev.ctr : null, prevLabel, language) },
      { label: txt.position, value: fmtPos(cur.position, language), badge: deltaBadge("position", cur.position, prev ? prev.position : null, prevLabel, language) }
    ];

    var foot = esc(reportId(client, client.month)) + " \u00b7 " + esc(label) + (options.badge ? " \u00b7 Made with Reportly" : "");
    var contact = signature(client);
    var prepared = fill(txt.preparedBy, { agency: agency }) + (contact.length ? " \u00b7 " + contact.join(" \u00b7 ") : "");

    return '<header class="rep__head">' +
      '<div class="rep__brand">' + logo +
      "<div><p class=\"rep__agency\">" + esc(agency) + '</p><p class="rep__kind">' + esc(txt.kind) + "</p></div>" +
      "</div>" +
      '<div class="rep__meta"><p class="rep__client">' + esc(name) + '</p><p class="rep__period">' + esc(period) + "</p><p>" + esc(label) + "</p></div>" +
      "</header>" +
      '<div class="rep__rule" aria-hidden="true"></div>' +
      '<section class="rep__kpis" aria-label="Key metrics">' +
      kpis.map(function (k) {
        return '<div class="rep__kpi"><span class="label">' + esc(k.label) + '</span><b class="value">' + k.value + "</b>" + k.badge + "</div>";
      }).join("") +
      "</section>" +
      '<section class="rep__chartcard">' +
      '<div class="rep__chart-head"><div><h3>' + esc(txt.chartTitle) + "</h3><p>" + esc(fill(txt.trend, { n: series.length, source: label })) + "</p></div>" +
      '<div class="rep__total"><b>' + fmtInt(cur.clicks, language) + "</b><span>" + esc(txt.clicksThisMonth) + "</span></div></div>" +
      chartHtml(series, { color: color, lang: language, height: 168 }) +
      "</section>" +
      '<section class="rep__note' + (comment ? "" : " is-empty") + '">' +
      "<h3>" + esc(txt.noteTitle) + "</h3>" +
      "<p>" + (comment ? esc(comment) : esc(txt.noteEmpty)) + "</p>" +
      '<p class="rep__sign">\u2014 ' + esc(agency) + "</p></section>" +
      quickWinsHtml(client, language) +
      tableHtml(txt.tableQueries, txt.colQuery, tables.queries, language) +
      tableHtml(txt.tablePages, txt.colPage, tables.pages, language) +
      '<footer class="rep__foot"><span>' + esc(prepared) + " \u00b7 " + esc(txt.confidential) + "</span><span>" + foot + "</span></footer>";
  }

  /* ---------------- interactive HTML export ---------------- */

  var EXPORT_CSS = [
    ":root{--ink:#0b1220;--ink2:#1c2637;--muted:#6b7689;--line:#e4e8f0;--brand:BRAND;--brand-soft:BRANDSOFT;--paper:#f4f6fa}",
    "*{box-sizing:border-box}",
    "html{-webkit-text-size-adjust:100%}",
    "body{margin:0;background:var(--paper);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;-webkit-font-smoothing:antialiased}",
    ".wrap{max-width:880px;margin:0 auto;padding:28px 18px 56px}",
    ".sheet{background:#fff;border-radius:14px;box-shadow:0 24px 60px -30px rgba(11,18,32,.35),0 0 0 1px rgba(11,18,32,.06);padding:34px 34px 26px}",
    ".rep__head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;flex-wrap:wrap}",
    ".rep__brand{display:flex;gap:12px;align-items:center;min-width:0}",
    ".rep__logo{width:44px;height:44px;border-radius:11px;display:grid;place-items:center;font-weight:700;font-size:16px;flex:none;overflow:hidden}",
    ".rep__logo img{width:100%;height:100%;object-fit:contain}",
    ".rep__agency{font-weight:700;font-size:17px;line-height:1.2;margin:0;letter-spacing:-.02em}",
    ".rep__kind{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);margin:3px 0 0}",
    ".rep__meta{text-align:right;flex:none}.rep__meta p{margin:2px 0 0;font-size:12.5px;color:var(--muted)}",
    ".rep__client{font-weight:600;font-size:14px;color:var(--ink)!important}.rep__period{color:var(--ink2)!important;font-weight:600}",
    ".rep__rule{height:3px;background:var(--brand);border-radius:2px;margin:20px 0 22px}",
    ".rep__kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}",
    ".rep__kpi{background:#f7f8fb;border:1px solid var(--line);border-radius:10px;padding:11px 12px}",
    ".rep__kpi .label{display:block;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:600}",
    ".rep__kpi .value{display:block;font-size:23px;letter-spacing:-.03em;font-variant-numeric:tabular-nums;margin-top:3px}",
    ".rep__delta{display:inline-flex;align-items:center;gap:4px;margin-top:5px;padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:600}",
    ".rep__delta.up{color:#0b7a4b;background:#e8f6ee}.rep__delta.down{color:#a32218;background:#fdeeec}.rep__delta.flat{color:#6b7689;background:#f2f4f8}",
    ".rep__delta small{font-weight:500;opacity:.75}",
    ".rep__chartcard{margin-top:14px;padding:16px 16px 10px;background:#fff;border:1px solid var(--line);border-radius:12px}",
    ".rep__chart-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}",
    ".rep__chart-head h3{margin:0;font-size:14.5px;letter-spacing:-.015em}.rep__chart-head p{margin:2px 0 0;font-size:11px;color:var(--muted)}",
    ".rep__total{text-align:right;flex:none}.rep__total b{display:block;font-size:20px;letter-spacing:-.03em;font-variant-numeric:tabular-nums}",
    ".rep__total span{font-size:10.5px;color:var(--muted)}",
    ".chart{display:grid;grid-template-columns:34px minmax(0,1fr) 34px;margin-top:8px;align-items:stretch}",
    ".chart__y{display:flex;flex-direction:column;justify-content:space-between;padding:2px 0 18px;font-size:9.5px;color:#9aa3b4}",
    ".chart__plot svg{display:block;width:100%;height:auto;overflow:visible}",
    ".chart__x{display:flex;justify-content:space-between;margin:0 34px;font-size:9.5px;color:#9aa3b4;padding-top:2px}",
    ".rep__note{margin-top:14px;padding:13px 16px;background:var(--brand-soft);border-radius:12px;border-left:3px solid var(--brand)}",
    ".rep__note h3{margin:0;font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--brand)}",
    ".rep__note p{margin:6px 0 0;font-size:13.5px;line-height:1.55;white-space:pre-line}",
    ".rep__sign{margin-top:6px!important;font-size:11.5px;color:var(--muted);font-weight:600}",
    ".rep__note.is-empty p{color:var(--muted);font-style:italic}",
    ".rep__quick{margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:13px 16px 12px}",
    ".rep__quick-head{display:flex;justify-content:space-between;align-items:baseline;gap:14px;flex-wrap:wrap}",
    ".rep__quick h3{margin:0;font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--brand)}",
    ".rep__quick-head p{margin:0;font-size:10.5px;color:var(--muted)}",
    ".rep__quick-list{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:7px 22px;counter-reset:qw}",
    ".rep__quick-list li{display:flex;gap:9px;align-items:baseline;min-width:0;padding-bottom:5px;border-bottom:1px dashed var(--line);counter-increment:qw}",
    ".rep__quick-list li::before{content:counter(qw);font-weight:700;font-size:10px;color:var(--brand);background:var(--brand-soft);border-radius:5px;padding:1px 5px;flex:none}",
    ".rep__quick-q{font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}",
    ".rep__quick-m{font-size:10.5px;color:var(--muted);flex:none;font-variant-numeric:tabular-nums}",
    ".rep__quick-none{margin:8px 0 0;font-size:12.5px;color:var(--muted)}",
    ".rep__table{margin-top:18px}",
    ".rep__table h3{margin:0;padding-bottom:6px;border-bottom:2px solid var(--ink);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase}",
    ".rep__table table{width:100%;border-collapse:collapse;font-size:12.5px;table-layout:fixed}",
    ".rep__table th{font-size:8.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);text-align:right;padding:6px 0 5px;font-weight:600;border-bottom:1px solid var(--line)}",
    ".rep__table td{padding:5px 0;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums}",
    ".rep__table th:first-child,.rep__table td:first-child{text-align:left;width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".rep__table td.d.up{color:#0b7a4b}.rep__table td.d.down{color:#a32218}.rep__table td.d.none{color:var(--muted)}",
    ".rep__foot{margin-top:16px;padding-top:9px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-size:9.5px;color:var(--muted)}",
    ".toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap}",
    ".toolbar p{margin:0;font-size:12.5px;color:#5c687d}",
    ".btn{appearance:none;border:0;cursor:pointer;font:inherit;font-weight:600;font-size:12.5px;padding:9px 14px;border-radius:9px;background:var(--ink);color:#fff;text-decoration:none}",
    ".btn--ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}",
    ".mark{display:inline-block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--brand);font-weight:700}",
    "@media(max-width:720px){.sheet{padding:22px 18px}.rep__kpis{grid-template-columns:1fr 1fr}.rep__quick-list{grid-template-columns:1fr}.rep__meta{text-align:left}}",
    "@media print{body{background:#fff}.wrap{padding:0;max-width:none}.sheet{box-shadow:none;border:0;padding:0}.toolbar{display:none}@page{size:A4 portrait;margin:13mm}}"
  ].join("\n");

  /* A single self-contained file: inline CSS, inline SVG, the logo as a data
     URL. No script, no font, no request of any kind - it opens from a download
     folder on a plane. */
  function interactiveHtml(client, options) {
    options = options || {};
    var language = lang(options.lang || client.lang);
    var txt = t(language);
    var color = normalizeHex(client.color) || "#1f5b4a";
    var agency = String(client.agency || "").trim() || "Your Agency";
    var name = String(client.name || "").trim() || "Client name";
    var period = monthLabel(client.month, language);
    var css = EXPORT_CSS.replace("BRANDSOFT", softColor(color)).replace("BRAND", color);
    var title = name + " \u2014 " + period + " SEO report";
    var body = reportHtml(client, { lang: language, badge: options.badge });
    return "<!DOCTYPE html>\n" +
      '<html lang="' + esc(language) + '">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      "<title>" + esc(title) + "</title>\n" +
      '<meta name="description" content="' + esc(period + " organic search report for " + name + ", prepared by " + agency) + '">\n' +
      '<meta name="generator" content="Reportly">\n' +
      "<style>\n" + css + "\n</style>\n</head>\n<body>\n" +
      '<div class="wrap">\n<div class="toolbar"><p><span class="mark">' + esc(txt.kind) + "</span></p>" +
      '<button class="btn" type="button" onclick="window.print()">Print / Save as PDF</button></div>\n' +
      '<article class="sheet" id="report">' + body + "</article>\n</div>\n</body>\n</html>\n";
  }

  ns.core = {
    esc: esc,
    fmtInt: fmtInt,
    fmtImp: fmtImp,
    fmtCtr: fmtCtr,
    fmtPos: fmtPos,
    fmtPct: fmtPct,
    initials: initials,
    slug: slug,
    normalizeHex: normalizeHex,
    softColor: softColor,
    readableOn: readableOn,
    prevMonthKey: prevMonthKey,
    monthLabel: monthLabel,
    monthShort: monthShort,
    parseCsv: parseCsv,
    readFile: readFile,
    preset: preset,
    presetSeries: presetSeries,
    sourceKind: sourceKind,
    sourceLabel: sourceLabel,
    sourceSeries: sourceSeries,
    visibleSeries: visibleSeries,
    viewData: viewData,
    tablesForView: tablesForView,
    quickWins: quickWins,
    autoComment: autoComment,
    sampleRows: sampleRows,
    reportHtml: reportHtml,
    interactiveHtml: interactiveHtml,
    reportId: reportId,
    languages: LANGS,
    languageLabel: function (code) { return LANG_LABELS[lang(code)] || LANG_LABELS.en; },
    months: MONTHS
  };
})(window.REPORTLY);
