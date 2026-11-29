/* Reportly - workspace storage.
   One workspace per browser, kept in localStorage. No server, no account.
   The shape is versioned so a future release can migrate old data. */
window.ReportlyStore = (function () {
  "use strict";

  var CFG = window.REPORTLY_CONFIG;
  var C = window.REPORTLY.core;
  var KEY = CFG.storage.key;
  var SNAPSHOT = CFG.storage.snapshotKey;

  function nowIso() { return new Date().toISOString(); }

  function newId() {
    return "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function presetClient(presetId, overrides) {
    var p = C.preset(presetId) || C.preset("plumbing");
    var client = {
      id: newId(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
      name: p.client,
      agency: p.agency,
      color: p.color,
      logo: "",
      contact: "",
      site: "",
      lang: "en",
      month: "2026-10",
      comments: Object.assign({}, p.comments),
      autoComments: {},
      source: { kind: "preset", presetId: p.id }
    };
    return Object.assign(client, overrides || {});
  }

  function blankClient(overrides) {
    return presetClient("plumbing", Object.assign({
      name: "",
      agency: "Your Agency",
      color: "#1746b0",
      comments: {},
      autoComments: {},
      month: "2026-10"
    }, overrides || {}));
  }

  function defaultWorkspace() {
    return {
      version: CFG.storage.schema,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      trialStartedAt: nowIso(),
      activeClientId: null,
      clients: [],
      license: null
    };
  }

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function normalizeCsv(csv) {
    if (!isPlainObject(csv) || !isPlainObject(csv.totals) || !Array.isArray(csv.list)) return null;
    return {
      name: String(csv.name || "Import").slice(0, 120),
      kind: csv.kind === "pages" ? "pages" : "queries",
      rows: Number(csv.rows) || csv.list.length,
      importedAt: csv.importedAt || nowIso(),
      list: csv.list.slice(0, 50).map(function (row) {
        return {
          label: String(row && row.label || "").slice(0, 160),
          clicks: Number(row && row.clicks) || 0,
          impressions: Number(row && row.impressions) || 0,
          ctr: Number(row && row.ctr) || 0,
          position: Number(row && row.position) || 0
        };
      }),
      totals: {
        clicks: Number(csv.totals.clicks) || 0,
        impressions: Number(csv.totals.impressions) || 0,
        ctr: Number(csv.totals.ctr) || 0,
        position: Number(csv.totals.position) || 0
      }
    };
  }

  /* CSV data is kept per export type: a Queries file and a Pages file can be
     imported together and both appear in one report. Workspaces written before
     that change stored `current` / `previous`; they are moved across here. */
  function normalizeSets(raw) {
    var sets = { queries: null, pages: null };
    if (isPlainObject(raw.sets)) {
      sets.queries = normalizeCsv(raw.sets.queries);
      sets.pages = normalizeCsv(raw.sets.pages);
    } else if (raw.current) {
      var current = normalizeCsv(raw.current);
      if (current) sets[current.kind] = current;
    }
    return sets;
  }

  function normalizePrev(raw) {
    var prev = { queries: null, pages: null };
    if (isPlainObject(raw.prev)) {
      prev.queries = normalizeCsv(raw.prev.queries);
      prev.pages = normalizeCsv(raw.prev.pages);
    } else if (raw.previous) {
      var previous = normalizeCsv(raw.previous);
      if (previous) prev[previous.kind] = previous;
    }
    return prev;
  }

  function normalizeClient(raw) {
    if (!isPlainObject(raw)) return null;
    var source;
    if (raw.source && raw.source.kind === "csv") {
      var sets = normalizeSets(raw.source);
      if (!sets.queries && !sets.pages) return null;
      source = { kind: "csv", sets: sets, prev: normalizePrev(raw.source) };
    } else {
      var presetId = raw.source && raw.source.presetId;
      source = { kind: "preset", presetId: C.preset(presetId) ? presetId : "plumbing" };
    }
    var comments = {};
    if (isPlainObject(raw.comments)) {
      Object.keys(raw.comments).forEach(function (key) {
        if (/^\d{4}-\d{2}$/.test(key) && typeof raw.comments[key] === "string") {
          comments[key] = raw.comments[key].slice(0, 600);
        }
      });
    }
    var autoComments = {};
    if (isPlainObject(raw.autoComments)) {
      Object.keys(raw.autoComments).forEach(function (key) {
        if (/^\d{4}-\d{2}$/.test(key) && raw.autoComments[key]) autoComments[key] = true;
      });
    }
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : newId(),
      createdAt: raw.createdAt || nowIso(),
      updatedAt: raw.updatedAt || nowIso(),
      name: String(raw.name == null ? "" : raw.name).slice(0, 48),
      agency: String(raw.agency == null ? "" : raw.agency).slice(0, 36),
      contact: String(raw.contact == null ? "" : raw.contact).slice(0, 60),
      site: String(raw.site == null ? "" : raw.site).slice(0, 60),
      lang: C.languages.indexOf(raw.lang) >= 0 ? raw.lang : "en",
      color: C.normalizeHex(raw.color) || "#1746b0",
      logo: typeof raw.logo === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(raw.logo) ? raw.logo : "",
      month: C.months.indexOf(raw.month) >= 0 ? raw.month : "2026-10",
      comments: comments,
      autoComments: autoComments,
      source: source
    };
  }

  function normalizeLicense(raw) {
    if (!isPlainObject(raw) || raw.status !== "granted") return null;
    return {
      key: typeof raw.key === "string" ? raw.key : "",
      displayKey: typeof raw.displayKey === "string" ? raw.displayKey : "",
      status: "granted",
      plan: typeof raw.plan === "string" ? raw.plan : "",
      benefitId: typeof raw.benefitId === "string" ? raw.benefitId : "",
      expiresAt: raw.expiresAt || null,
      validatedAt: raw.validatedAt || nowIso(),
      activationId: typeof raw.activationId === "string" ? raw.activationId : ""
    };
  }

  function normalize(raw) {
    if (!isPlainObject(raw) || !Array.isArray(raw.clients)) return null;
    var clients = raw.clients.map(normalizeClient).filter(Boolean);
    var ids = clients.map(function (c) { return c.id; });
    var active = ids.indexOf(raw.activeClientId) >= 0 ? raw.activeClientId : (ids[0] || null);
    return {
      version: CFG.storage.schema,
      createdAt: raw.createdAt || nowIso(),
      updatedAt: raw.updatedAt || nowIso(),
      trialStartedAt: raw.trialStartedAt || nowIso(),
      activeClientId: active,
      clients: clients,
      license: normalizeLicense(raw.license)
    };
  }

  function read(key) {
    try {
      var text = window.localStorage.getItem(key);
      if (!text) return null;
      return JSON.parse(text);
    } catch (err) {
      return null;
    }
  }

  function load() {
    var raw = read(KEY);
    if (raw == null) return null;
    var ws = normalize(raw);
    if (!ws) {
      /* Keep the unreadable copy instead of throwing it away. */
      try { window.localStorage.setItem(SNAPSHOT + ".corrupt." + Date.now(), JSON.stringify(raw)); } catch (e) {}
      return null;
    }
    return ws;
  }

  function save(ws) {
    ws.updatedAt = nowIso();
    var text = JSON.stringify(ws);
    try {
      window.localStorage.setItem(KEY, text);
      return true;
    } catch (err) {
      return false;
    }
  }

  function snapshot(ws) {
    try {
      window.localStorage.setItem(SNAPSHOT, JSON.stringify({ savedAt: nowIso(), workspace: ws }));
      return true;
    } catch (err) {
      return false;
    }
  }

  function lastSnapshot() {
    var raw = read(SNAPSHOT);
    return raw && raw.workspace ? raw : null;
  }

  function clearAll() {
    try {
      window.localStorage.removeItem(KEY);
      window.localStorage.removeItem(SNAPSHOT);
    } catch (err) {}
  }

  function backupEnvelope(ws) {
    return {
      app: "reportly",
      schema: CFG.storage.schema,
      exportedAt: nowIso(),
      clients: ws.clients.length,
      workspace: ws
    };
  }

  function parseBackup(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      return { ok: false, error: "That file is not valid JSON." };
    }
    var candidate = parsed && parsed.workspace ? parsed.workspace : parsed;
    var ws = normalize(candidate);
    if (!ws) return { ok: false, error: "That file is not a Reportly workspace backup." };
    return {
      ok: true,
      workspace: ws,
      meta: {
        exportedAt: parsed && parsed.exportedAt ? parsed.exportedAt : "",
        clients: ws.clients.length
      }
    };
  }

  function bytesOf(ws) {
    try {
      return new Blob([JSON.stringify(ws)]).size;
    } catch (err) {
      return JSON.stringify(ws).length;
    }
  }

  function activeClient(ws) {
    if (!ws) return null;
    var found = null;
    ws.clients.forEach(function (c) { if (c.id === ws.activeClientId) found = c; });
    return found || ws.clients[0] || null;
  }

  return {
    nowIso: nowIso,
    newId: newId,
    defaultWorkspace: defaultWorkspace,
    presetClient: presetClient,
    blankClient: blankClient,
    load: load,
    save: save,
    snapshot: snapshot,
    lastSnapshot: lastSnapshot,
    clearAll: clearAll,
    backupEnvelope: backupEnvelope,
    parseBackup: parseBackup,
    bytesOf: bytesOf,
    activeClient: activeClient,
    normalize: normalize,
    keys: { workspace: KEY, snapshot: SNAPSHOT }
  };
})();
