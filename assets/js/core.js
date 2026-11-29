/* Reportly - report core: formatting, CSV parsing, the SVG chart and the
   report sheet itself. Pure functions; no storage, no network. */
window.REPORTLY = window.REPORTLY || {};
(function (ns) {
  "use strict";

  var D = ns.data;
  var MONTHS = D.MONTH_KEYS;

  /* ---------------- formatting ---------------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtInt(n) { return Math.round(n || 0).toLocaleString("en-US"); }

  function fmtImp(n) {
    n = n || 0;
    if (n >= 10000) {
      var k = n / 1000;
      return (k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")) + "k";
    }
    return fmtInt(n);
  }

  function fmtCtr(n) { return (n || 0).toFixed(2) + "%"; }
  function fmtPos(n) { return n ? Number(n).toFixed(1) : "\u2013"; }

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

  function monthLabel(key) { return D.monthLabel(key) || ""; }
  function monthShort(key) { return D.monthShort(key) || ""; }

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

  function sourceKind(client) {
    return client && client.source && client.source.kind === "csv" ? "csv" : "preset";
  }

  function sourceLabel(client) {
    return sourceKind(client) === "csv" ? "Search Console CSV" : "Sample data (synthetic)";
  }

  function sourceSeries(client) {
    if (sourceKind(client) === "csv") {
      var cur = client.source.current;
      if (!cur) return [];
      var series = [{ key: client.month, clicks: cur.totals.clicks, impressions: cur.totals.impressions, ctr: cur.totals.ctr, position: cur.totals.position }];
      var prev = client.source.previous;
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

  function tablesForView(client, cur, prev) {
    if (sourceKind(client) === "csv") {
      var curData = client.source.current;
      if (!curData) return { queries: [], pages: [] };
      var prevMap = new Map();
      if (client.source.previous) {
        client.source.previous.list.forEach(function (r) { prevMap.set(r.label, r.clicks); });
      }
      var attach = function (rows) {
        return rows.map(function (r) {
          return Object.assign({}, r, { delta: prevMap.has(r.label) ? r.clicks - prevMap.get(r.label) : null });
        });
      };
      return {
        queries: curData.kind === "queries" ? attach(curData.list.slice(0, 8)) : [],
        pages: curData.kind === "pages" ? attach(curData.list.slice(0, 6)) : []
      };
    }

    var base = presetTables(client.source && client.source.presetId);
    var factor = base.clicks ? cur.clicks / base.clicks : 1;
    var prevFactor = prev && base.clicks ? prev.clicks / base.clicks : null;
    var shift = cur.position - base.position;

    var scale = function (rows, limit) {
      return rows.slice(0, limit).map(function (r) {
        var clicks = Math.max(0, Math.round(r.clicks * factor));
        var impressions = Math.max(clicks, Math.round(r.impressions * factor));
        var prevClicks = prevFactor == null ? null : Math.round(r.clicks * prevFactor);
        return {
          label: r.label,
          clicks: clicks,
          impressions: impressions,
          ctr: impressions ? +((clicks / impressions) * 100).toFixed(2) : 0,
          position: Math.max(1, +(r.position + shift).toFixed(1)),
          delta: prevClicks == null ? null : clicks - prevClicks
        };
      });
    };
    return { queries: scale(base.queries, 8), pages: scale(base.pages, 6) };
  }

  function sampleRows(client) {
    var series = visibleSeries(client);
    var cur = series[series.length - 1];
    var prev = series.length > 1 ? series[series.length - 2] : null;
    if (!cur) return { rows: [], kind: "queries" };
    var tables = tablesForView(client, cur, prev);
    var rows = tables.pages.length ? tables.pages : tables.queries;
    return { rows: rows, kind: tables.pages.length ? "pages" : "queries" };
  }

  /* ---------------- report sheet ---------------- */

  function arrow(direction) {
    if (direction === "up") return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 8.2V1.8M1.8 5L5 1.8 8.2 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (direction === "down") return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 1.8v6.4M1.8 5L5 8.2 8.2 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  function deltaBadge(kind, cur, prev, prevLabel) {
    if (prev == null || !isFinite(prev)) {
      return '<span class="rep__delta flat">' + arrow("flat") + 'First month</span>';
    }
    if (kind === "position") {
      var diff = cur - prev;
      var better = diff < -0.05;
      var worse = diff > 0.05;
      if (!better && !worse) {
        return '<span class="rep__delta flat">' + arrow("flat") + 'No change <small>vs ' + esc(prevLabel) + '</small></span>';
      }
      return '<span class="rep__delta ' + (better ? "up" : "down") + '">' + arrow(better ? "down" : "up") +
        Math.abs(diff).toFixed(1) + ' <small>vs ' + esc(prevLabel) + '</small></span>';
    }
    if (kind === "ctr") {
      var pts = cur - prev;
      var cls = pts > 0.005 ? "up" : pts < -0.005 ? "down" : "flat";
      return '<span class="rep__delta ' + cls + '">' + arrow(pts > 0 ? "up" : pts < 0 ? "down" : "flat") +
        (pts >= 0 ? "+" : "") + pts.toFixed(2) + ' pts <small>vs ' + esc(prevLabel) + '</small></span>';
    }
    var pct = prev ? ((cur - prev) / prev) * 100 : 0;
    var cls2 = pct > 0.05 ? "up" : pct < -0.05 ? "down" : "flat";
    return '<span class="rep__delta ' + cls2 + '">' + arrow(pct > 0 ? "up" : pct < 0 ? "down" : "flat") +
      (pct >= 0 ? "+" : "") + pct.toFixed(1) + '% <small>vs ' + esc(prevLabel) + '</small></span>';
  }

  function chartHtml(series) {
    if (!series.length) return '<div class="chart__empty">No data yet.</div>';
    var W = 600;
    var H = 200;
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
        "<title>" + esc(monthLabel(d.key)) + ": " + fmtInt(d.clicks) + " clicks, " + fmtInt(d.impressions) + " impressions</title></circle>" +
        '<circle cx="' + clickPts[i][0].toFixed(1) + '" cy="' + clickPts[i][1].toFixed(1) + '" r="' + (i === series.length - 1 ? 4 : 2.8) + '" fill="var(--brand)" stroke="#ffffff" stroke-width="1.6"/></g>';
    }).join("");

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Clicks for the last ' + series.length + ' months">' +
      grid +
      '<defs><linearGradient id="repArea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--brand)" stop-opacity="0.20"/>' +
      '<stop offset="100%" stop-color="var(--brand)" stop-opacity="0.015"/></linearGradient></defs>' +
      (areaPath ? '<path d="' + areaPath + '" fill="url(#repArea)"/>' : "") +
      (linePath ? '<path d="' + linePath + '" fill="none" stroke="var(--brand)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' : "") +
      hits +
      (series.length === 1 ? '<circle cx="' + clickPts[0][0].toFixed(1) + '" cy="' + clickPts[0][1].toFixed(1) + '" r="4" fill="var(--brand)" stroke="#fff" stroke-width="1.6"/>' : "") +
      "</svg>";

    var xLabels = series.map(function (d) { return "<span>" + esc(monthShort(d.key)) + "</span>"; }).join("");

    return '<div class="chart">' +
      '<div class="chart__y chart__y--l"><span>' + fmtImp(topClicks) + '</span><span>' + fmtImp(topClicks / 2) + '</span><span>0</span></div>' +
      '<div class="chart__plot">' + svg + '</div>' +
      '<div class="chart__y chart__y--r" aria-hidden="true"></div>' +
      "</div>" +
      '<div class="chart__x">' + xLabels + "</div>";
  }

  function tableHtml(title, firstHeader, rows) {
    if (!rows.length) return "";
    var body = rows.map(function (r) {
      var deltaClass = r.delta == null ? "none" : r.delta > 0 ? "up" : r.delta < 0 ? "down" : "none";
      var deltaText = r.delta == null ? "\u2013" : (r.delta > 0 ? "+" : "") + fmtInt(r.delta);
      return "<tr>" +
        '<td title="' + esc(r.label) + '">' + esc(r.label) + "</td>" +
        "<td>" + fmtInt(r.clicks) + "</td>" +
        "<td>" + fmtImp(r.impressions) + "</td>" +
        "<td>" + fmtCtr(r.ctr) + "</td>" +
        '<td class="pos">' + fmtPos(r.position) + "</td>" +
        '<td class="d ' + deltaClass + '">' + deltaText + "</td>" +
        "</tr>";
    }).join("");
    return '<section class="rep__table">' +
      "<h3>" + esc(title) + "</h3>" +
      "<table><thead><tr>" +
      '<th scope="col">' + esc(firstHeader) + "</th>" +
      '<th scope="col">Clicks</th><th scope="col">Impr.</th><th scope="col">CTR</th><th scope="col">Avg. pos.</th><th scope="col">&Delta; clicks</th>' +
      "</tr></thead><tbody>" + body + "</tbody></table></section>";
  }

  function reportId(client, month) {
    return "RPT-" + String(month || "").replace("-", "") + "-" + initials(client.name);
  }

  function reportHtml(client, options) {
    options = options || {};
    var series = visibleSeries(client);
    if (!series.length) {
      return '<div class="rep-empty"><p>No data yet.</p><p>Pick a sample client or upload a Search Console CSV to build the first report.</p></div>';
    }
    var cur = series[series.length - 1];
    var prev = series.length > 1 ? series[series.length - 2] : null;
    var prevLabel = prev ? monthShort(prev.key) : "";
    var period = monthLabel(cur.key) || "\u2014";
    var tables = tablesForView(client, cur, prev);
    var agency = String(client.agency || "").trim() || "Your Agency";
    var name = String(client.name || "").trim() || "Client name";
    var color = normalizeHex(client.color) || "#1f5b4a";
    var comment = ((client.comments || {})[client.month] || "").trim();
    var label = sourceLabel(client);

    var logo = client.logo
      ? '<span class="rep__logo rep__logo--img"><img src="' + esc(client.logo) + '" alt="' + esc(agency) + ' logo"></span>'
      : '<span class="rep__logo" style="background:' + esc(color) + ";color:" + readableOn(color) + '">' + esc(initials(agency)) + "</span>";

    var kpis = [
      { label: "Clicks", value: fmtInt(cur.clicks), badge: deltaBadge("count", cur.clicks, prev ? prev.clicks : null, prevLabel) },
      { label: "Impressions", value: fmtImp(cur.impressions), badge: deltaBadge("count", cur.impressions, prev ? prev.impressions : null, prevLabel) },
      { label: "Avg. CTR", value: fmtCtr(cur.ctr), badge: deltaBadge("ctr", cur.ctr, prev ? prev.ctr : null, prevLabel) },
      { label: "Avg. position", value: fmtPos(cur.position), badge: deltaBadge("position", cur.position, prev ? prev.position : null, prevLabel) }
    ];

    var foot = esc(reportId(client, client.month)) + " \u00b7 " + esc(label) + (options.badge ? " \u00b7 Made with Reportly" : "");

    return '<header class="rep__head">' +
      '<div class="rep__brand">' + logo +
      "<div><p class=\"rep__agency\">" + esc(agency) + '</p><p class="rep__kind">Monthly SEO performance report</p></div>' +
      "</div>" +
      '<div class="rep__meta"><p class="rep__client">' + esc(name) + '</p><p class="rep__period">' + esc(period) + "</p><p>" + esc(label) + "</p></div>" +
      "</header>" +
      '<div class="rep__rule" aria-hidden="true"></div>' +
      '<section class="rep__kpis" aria-label="Key metrics">' +
      kpis.map(function (k) {
        return '<div class="rep__kpi"><span class="label">' + k.label + '</span><b class="value">' + k.value + "</b>" + k.badge + "</div>";
      }).join("") +
      "</section>" +
      '<section class="rep__chartcard">' +
      '<div class="rep__chart-head"><div><h3>Organic search performance</h3><p>' + series.length + "-month trend \u00b7 " + esc(label) + "</p></div>" +
      '<div class="rep__total"><b>' + fmtInt(cur.clicks) + "</b><span>clicks this month</span></div></div>" +
      chartHtml(series) +
      "</section>" +
      '<section class="rep__note' + (comment ? "" : " is-empty") + '">' +
      "<h3>What happened this month</h3>" +
      "<p>" + (comment ? esc(comment) : "No commentary for this month yet. Write two sentences in the panel and they appear here.") + "</p>" +
      '<p class="rep__sign">\u2014 ' + esc(agency) + "</p></section>" +
      tableHtml("Top queries", "Query", tables.queries) +
      tableHtml("Top pages", "Page", tables.pages) +
      '<footer class="rep__foot"><span>Prepared by ' + esc(agency) + " \u00b7 Confidential</span><span>" + foot + "</span></footer>";
  }

  ns.core = {
    esc: esc,
    fmtInt: fmtInt,
    fmtImp: fmtImp,
    fmtCtr: fmtCtr,
    fmtPos: fmtPos,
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
    tablesForView: tablesForView,
    sampleRows: sampleRows,
    reportHtml: reportHtml,
    reportId: reportId,
    months: MONTHS
  };
})(window.REPORTLY);
