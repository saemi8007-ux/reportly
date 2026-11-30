/* Reportly - the app shell: clients, settings, storage, licensing UI. */
(function () {
  "use strict";

  var CFG = window.REPORTLY_CONFIG;
  var C = window.REPORTLY.core;
  var Store = window.ReportlyStore;
  var Lic = window.ReportlyLicense;

  var ws = null;
  var saveTimer = null;
  var preferredPlan = "";
  var confirmHandler = null;
  var lastFocus = null;
  var lastImportError = null;

  function byId(id) { return document.getElementById(id); }

  function clientLabel(client) {
    if (!client) return "Untitled client";
    var name = String(client.name || "").trim();
    return name || "Untitled client";
  }

  function shortMonth(key) {
    var parts = String(key || "").split("-");
    return C.monthShort(key) + (parts[0] ? " " + parts[0] : "");
  }

  function touch(client) {
    if (client) client.updatedAt = Store.nowIso();
  }

  /* ---------------- saving ---------------- */

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 220);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    if (!Store.save(ws)) {
      toast("This browser could not save. Back up your workspace and free some space.");
    }
    renderStorage();
  }

  function toast(message) {
    var el = byId("toast");
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("is-on"); }, 3400);
  }

  function announce(message) {
    var el = byId("liveStatus");
    if (el) el.textContent = message;
  }

  /* ---------------- rendering ---------------- */

  function renderAll() {
    ensureAutoComment(Store.activeClient(ws));
    renderClientList();
    renderActiveClient();
    renderReport();
    renderPill();
    renderStorage();
    renderLimitHint();
  }

  /* The monthly note writes itself from the imported numbers until the user
     types over it. `autoComments[month]` remembers which notes are still the
     machine's, so a hand-written line is never replaced. */
  function ensureAutoComment(client) {
    if (!client) return false;
    var month = client.month;
    var auto = client.autoComments || (client.autoComments = {});
    var existing = String((client.comments || {})[month] || "").trim();
    if (auto[month] === false) return false;
    if (existing && auto[month] !== true) return false;
    var text = C.autoComment(client, client.lang);
    if (!text) return false;
    if (text === existing) return false;
    client.comments = client.comments || {};
    client.comments[month] = text;
    auto[month] = true;
    return true;
  }

  function regenerateComment() {
    var client = Store.activeClient(ws);
    if (!client) return;
    var month = client.month;
    client.comments = client.comments || {};
    delete client.comments[month];
    client.autoComments = client.autoComments || {};
    client.autoComments[month] = true;
    ensureAutoComment(client);
    byId("comment").value = client.comments[month] || "";
    updateCounter();
    touch(client);
    saveNow();
    renderClientList();
    renderReport();
    toast("Summary rewritten from the current data. Edit it as you like.");
  }

  function renderClientList() {
    var list = byId("clientList");
    list.innerHTML = "";
    ws.clients.forEach(function (client) {
      var li = document.createElement("li");
      li.className = "client-item";

      var row = document.createElement("button");
      row.type = "button";
      row.className = "client-row" + (client.id === ws.activeClientId ? " is-active" : "");
      row.setAttribute("data-id", client.id);
      row.setAttribute("aria-pressed", client.id === ws.activeClientId ? "true" : "false");

      var mark = document.createElement("span");
      mark.className = "client-row__mark";
      mark.style.background = client.color;
      mark.style.color = C.readableOn(client.color);
      mark.textContent = C.initials(client.agency || client.name);

      var text = document.createElement("span");
      text.className = "client-row__text";
      var name = document.createElement("b");
      name.textContent = clientLabel(client);
      var meta = document.createElement("span");
      meta.className = "client-row__meta";
      var sourceName = client.source.kind === "csv" ? "CSV import" : (C.preset(client.source.presetId).label + " sample");
      meta.textContent = sourceName + " \u00b7 " + shortMonth(client.month);
      text.appendChild(name);
      text.appendChild(meta);

      row.appendChild(mark);
      row.appendChild(text);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "client-row__del";
      del.setAttribute("aria-label", "Delete " + clientLabel(client));
      del.textContent = "\u00d7";
      del.addEventListener("click", function (event) {
        event.stopPropagation();
        askDelete(client);
      });

      li.appendChild(row);
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function setPanelEnabled(enabled) {
    var ids = ["clientName", "agencyName", "agencyContact", "agencySite", "reportLang", "brandColor", "brandHex", "reportMonth", "comment", "logoPick", "dropzone", "prevCsvInput", "downloadSample", "resetData", "clearPrev", "logoClear", "commentAuto"];
    ids.forEach(function (id) {
      var el = byId(id);
      if (el) el.disabled = !enabled;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".preset-btn"), function (btn) {
      btn.disabled = !enabled;
    });
    byId("panel").classList.toggle("is-empty", !enabled);
  }

  function renderActiveClient() {
    var client = Store.activeClient(ws);
    setPanelEnabled(!!client);
    if (!client) {
      ["clientName", "agencyName", "agencyContact", "agencySite", "brandHex", "comment"].forEach(function (id) { byId(id).value = ""; });
      byId("logoPreview").textContent = "A";
      byId("logoPreview").classList.remove("has-image");
      byId("commentMonth").textContent = "";
      byId("commentCount").textContent = "0";
      byId("dataStatusText").innerHTML = "No client selected";
      return;
    }

    byId("clientName").value = client.name;
    byId("agencyName").value = client.agency;
    byId("agencyContact").value = client.contact || "";
    byId("agencySite").value = client.site || "";
    byId("reportLang").value = client.lang || "en";
    byId("brandColor").value = client.color;
    byId("brandHex").value = client.color.toUpperCase();
    byId("brandHex").removeAttribute("aria-invalid");
    byId("reportMonth").value = client.month;
    byId("comment").value = client.comments[client.month] || "";
    byId("commentMonth").textContent = C.monthLabel(client.month);
    updateCounter();
    byId("commentAuto").setAttribute("aria-pressed", (client.autoComments || {})[client.month] ? "true" : "false");
    byId("commentAutoLabel").textContent = (client.autoComments || {})[client.month] ? "Auto-written from your data" : "Your own words";

    var preview = byId("logoPreview");
    if (client.logo) {
      preview.classList.add("has-image");
      preview.style.background = "transparent";
      preview.style.backgroundImage = "url(" + JSON.stringify(client.logo) + ")";
      preview.textContent = "";
    } else {
      preview.classList.remove("has-image");
      preview.style.backgroundImage = "";
      preview.style.background = client.color;
      preview.style.color = C.readableOn(client.color);
      preview.textContent = C.initials(client.agency || client.name);
    }
    byId("logoClear").hidden = !client.logo;

    Array.prototype.forEach.call(document.querySelectorAll(".preset-btn"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-preset") === (client.source.kind === "preset" ? client.source.presetId : "") ? "true" : "false");
    });

    byId("resetData").hidden = client.source.kind !== "csv";
    var hasPrev = client.source.kind === "csv" && !!client.source.previous;
    byId("clearPrev").hidden = !hasPrev;
    updateStatus();
  }

  function renderReport() {
    var report = byId("report");
    var client = Store.activeClient(ws);
    if (client) {
      ensureAutoComment(client);
      var field = byId("comment");
      var text = client.comments[client.month] || "";
      if (document.activeElement !== field && field.value !== text) {
        field.value = text;
        updateCounter();
      }
    }
    if (!client) {
      report.style.removeProperty("--brand");
      report.style.removeProperty("--brand-soft");
      report.innerHTML =
        '<div class="rep-empty"><p class="rep-empty__tag">No clients yet</p>' +
        '<h2>Start your first client report</h2>' +
        '<p>Add a client on the left, or load one of the three sample clients to see the whole report in a minute.</p>' +
        '<div class="rep-empty__actions">' +
        '<button type="button" class="btn btn--primary" data-sample="plumbing">Use the sample client</button>' +
        '<button type="button" class="btn btn--ghost" data-action="add">Add a blank client</button>' +
        "</div></div>";
      return;
    }
    report.style.setProperty("--brand", client.color);
    report.style.setProperty("--brand-soft", C.softColor(client.color));
    var status = Lic.status(ws);
    report.innerHTML = C.reportHtml(client, { badge: status.badge, lang: client.lang });
  }

  function renderPill() {
    var status = Lic.status(ws);
    var pill = byId("trialPill");
    pill.textContent = status.label;
    pill.setAttribute("data-tier", status.tier);
    pill.title = status.licensed
      ? "Licensed to " + status.planName + ". Click for plan details."
      : "Free trial with up to " + CFG.trial.clients + " clients. Click for plans and license activation.";
    byId("workspaceTitle").textContent = ws.clients.length + (ws.clients.length === 1 ? " client" : " clients");
  }

  function renderStorage() {
    if (!ws) return;
    var kb = Math.max(1, Math.round(Store.bytesOf(ws) / 1024));
    byId("storageLine").textContent = ws.clients.length + (ws.clients.length === 1 ? " client" : " clients") +
      " \u00b7 " + kb + " KB stored in this browser \u00b7 no server copy";
  }

  function renderLimitHint() {
    var status = Lic.status(ws);
    var count = ws.clients.length;
    var hint;
    if (status.licensed) {
      hint = count + " of " + status.limit + " client slots used on " + status.planName + ".";
      if (count > status.limit) hint = count + " clients saved, but " + status.planName + " covers " + status.limit + ". Remove the extras or pick a larger plan.";
    } else if (status.trialActive) {
      hint = count + " of " + status.limit + " client slots used during the free trial \u00b7 " + status.daysLeft + (status.daysLeft === 1 ? " day" : " days") + " left.";
    } else {
      hint = "The free trial has ended, so this workspace keeps " + CFG.trial.freeClients + " client free. A license adds more.";
    }
    byId("limitHint").textContent = hint;
  }

  function updateCounter() {
    var el = byId("comment");
    var counter = byId("commentCount");
    counter.textContent = String(el.value.length);
    counter.parentNode.classList.toggle("is-near", el.value.length > 540);
  }

  function updateStatus(message, isError) {
    var box = byId("dataStatus");
    var text = byId("dataStatusText");
    var client = Store.activeClient(ws);
    box.classList.toggle("is-error", !!isError);
    box.classList.toggle("is-csv", !isError && client && C.sourceKind(client) === "csv");
    if (message) { text.innerHTML = message; return; }
    if (!client) { text.textContent = "No client selected"; return; }
    if (C.sourceKind(client) === "csv") {
      var sets = client.source.sets || {};
      var bits = [];
      var names = [];
      var clicks = 0;
      var rows = 0;
      ["queries", "pages"].forEach(function (kind) {
        var set = sets[kind];
        if (!set) return;
        bits.push(kind);
        names.push(C.esc(set.name));
        clicks += set.totals.clicks;
        rows += set.rows;
      });
      var prevBits = [];
      ["queries", "pages"].forEach(function (kind) {
        if (client.source.prev && client.source.prev[kind]) prevBits.push(kind);
      });
      var primary = sets.queries || sets.pages;
      var prev = prevBits.length ? " \u00b7 compared with last month" + (prevBits.length === 1 ? " (" + prevBits[0] + ")" : "") : "";
      text.innerHTML = "Imported <b>" + names.join("</b> + <b>") + "</b> \u00b7 " + bits.join(" + ") + " \u00b7 " +
        C.fmtInt(primary.totals.clicks) + " clicks (queries) \u00b7 " + C.fmtInt(rows) + " rows" + prev;
    } else {
      var preset = C.preset(client.source.presetId);
      text.innerHTML = "Sample data \u00b7 <b>" + C.esc(preset.client) + "</b> \u00b7 " + preset.queries.length +
        " queries, " + preset.pages.length + " pages";
    }
  }

  /* ---------------- clients ---------------- */

  function createClient(overrides) {
    var active = Store.activeClient(ws);
    var client = Store.blankClient(Object.assign({
      agency: active ? active.agency : "Your Agency",
      color: active ? active.color : "#1746b0",
      contact: active ? active.contact : "",
      site: active ? active.site : "",
      lang: active ? active.lang : "en"
    }, overrides || {}));
    ws.clients.push(client);
    ws.activeClientId = client.id;
    touch(client);
    saveNow();
    renderAll();
    return client;
  }

  function addClient() {
    var status = Lic.status(ws);
    if (ws.clients.length >= status.limit) {
      openLicense("limit");
      announce("Client limit reached.");
      return;
    }
    var client = createClient();
    openPanel();
    byId("clientName").focus();
    toast("New client added. Name it, then upload their Search Console CSV.");
    announce("New client added.");
  }

  function selectClient(id) {
    if (ws.activeClientId === id) return;
    ws.activeClientId = id;
    saveNow();
    renderAll();
  }

  function askDelete(client) {
    askConfirm({
      title: "Delete " + clientLabel(client) + "?",
      text: "This removes the client, its monthly notes and its imported data from this browser. A workspace backup file keeps a copy.",
      ok: "Delete client",
      danger: true
    }, function () {
      var index = ws.clients.indexOf(client);
      ws.clients.splice(index, 1);
      if (ws.activeClientId === client.id) {
        var next = ws.clients[Math.min(index, ws.clients.length - 1)];
        ws.activeClientId = next ? next.id : null;
      }
      saveNow();
      renderAll();
      toast("Deleted " + clientLabel(client) + ".");
    });
  }

  function applyPreset(presetId) {
    var client = Store.activeClient(ws);
    if (!client) return;
    var preset = C.preset(presetId);
    if (!preset) return;
    client.source = { kind: "preset", presetId: preset.id };
    client.month = "2026-10";
    client.comments = Object.assign({}, preset.comments);
    client.autoComments = {};
    touch(client);
    saveNow();
    renderAll();
    toast("Loaded the " + preset.label + " sample data.");
    announce(preset.label + " sample loaded.");
  }

  /* ---------------- data imports ---------------- */

  /* One drop can carry both Search Console exports. Each file is parsed on its
     own, the header decides whether it holds Queries or Pages, and the two land
     side by side in the same report. A second file of the same type replaces
     the first. */
  function importFiles(files, isPrevious) {
    var client = Store.activeClient(ws);
    if (!client || !files || !files.length) return;
    var list = Array.prototype.slice.call(files);
    var errors = [];
    Promise.all(list.map(function (file) {
      return C.readFile(file).then(function (text) {
        var parsed = C.parseCsv(text, file.name);
        parsed.importedAt = Store.nowIso();
        parsed.list = parsed.list.slice(0, 50);
        return parsed;
      }).catch(function (err) {
        errors.push(err.message + " (" + file.name + ")");
        return null;
      });
    })).then(function (results) {
      var parsed = results.filter(Boolean);
      if (!parsed.length) throw new Error(errors[0] || "That file could not be read.");

      if (isPrevious) {
        var current = client.source && client.source.kind === "csv" ? client.source.sets : null;
        if (!current || (!current.queries && !current.pages)) {
          throw new Error("Upload this month's CSV first, then last month's.");
        }
        client.source.prev = client.source.prev || { queries: null, pages: null };
        parsed.forEach(function (set) {
          client.source.prev[set.kind] = set;
        });
        var kinds = parsed.map(function (set) { return set.kind; }).join(" + ");
        toast("Comparing with last month" + (parsed.length > 1 ? " (" + kinds + ")" : " (" + parsed[0].name + ")") + ".");
      } else {
        var wasPreset = !client.source || client.source.kind !== "csv";
        var sets = (!wasPreset && client.source.sets) || { queries: null, pages: null };
        var prev = (!wasPreset && client.source.prev) || { queries: null, pages: null };
        parsed.forEach(function (set) { sets[set.kind] = set; });
        /* The sample commentary belongs to the sample data. Once a real export
           lands, the note is rewritten from the numbers unless the user has
           already written this month's note by hand. */
        if (wasPreset) {
          client.autoComments = client.autoComments || {};
          if (client.autoComments[client.month] !== false) {
            client.comments = {};
            client.autoComments[client.month] = true;
          }
        }
        client.source = { kind: "csv", sets: sets, prev: prev };
        var clicks = 0;
        var rows = 0;
        parsed.forEach(function (set) { clicks += set.totals.clicks; rows += set.rows; });
        var names = parsed.map(function (set) { return set.name; }).join(" + ");
        toast("Parsed " + (parsed.length > 1 ? parsed.length + " files" : names) + " \u00b7 " + C.fmtInt(rows) +
          " rows \u00b7 " + C.fmtInt(clicks) + " clicks. Stored as " + C.monthLabel(client.month) + ".");
      }

      lastImportError = null;
      ensureAutoComment(client);
      touch(client);
      saveNow();
      renderAll();
      if (errors.length) {
        updateStatus(C.esc(errors[0]), true);
        toast(errors[0]);
      }
      announce("Imported " + parsed.map(function (set) { return set.name; }).join(" and ") + ".");
    }).catch(function (err) {
      lastImportError = err.message;
      var box = byId("dropzone");
      box.classList.add("is-error");
      updateStatus(C.esc(err.message), true);
      toast(err.message);
      announce(err.message);
      setTimeout(function () { box.classList.remove("is-error"); }, 2800);
    }).then(function () {
      byId("csvInput").value = "";
      byId("prevCsvInput").value = "";
    });
  }

  function csvCell(value) {
    var s = String(value);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function downloadSample() {
    var client = Store.activeClient(ws);
    if (!client) return;
    var picked = C.sampleRows(client);
    var header = picked.kind === "pages" ? "Top pages" : "Top queries";
    var lines = [header + ",Clicks,Impressions,CTR,Position"];
    picked.rows.forEach(function (r) {
      lines.push([csvCell(r.label), r.clicks, r.impressions, r.ctr.toFixed(2) + "%", r.position.toFixed(1)].join(","));
    });
    var blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, "search-console-" + picked.kind + "-" + C.slug(client.name) + ".csv");
    toast("Sample CSV downloaded. Drop it back in to test the parser.");
  }

  /* ---------------- workspace files ---------------- */

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function backupWorkspace() {
    var envelope = Store.backupEnvelope(ws);
    var blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
    downloadBlob(blob, "reportly-workspace-" + new Date().toISOString().slice(0, 10) + ".json");
    toast("Workspace saved to a file. Keep it somewhere you will find it again.");
  }

  function restoreWorkspace(file) {
    if (!file) return;
    C.readFile(file).then(function (text) {
      var parsed = Store.parseBackup(text);
      if (!parsed.ok) {
        toast(parsed.error);
        return;
      }
      var meta = parsed.meta;
      askConfirm({
        title: "Replace this workspace?",
        text: "The backup holds " + meta.clients + (meta.clients === 1 ? " client" : " clients") +
          (meta.exportedAt ? ", exported " + meta.exportedAt.slice(0, 10) : "") +
          ". The workspace currently open is saved as a local snapshot first.",
        ok: "Replace workspace",
        danger: false
      }, function () {
        Store.snapshot(ws);
        ws = parsed.workspace;
        if (!ws.trialStartedAt) ws.trialStartedAt = Store.nowIso();
        Store.save(ws);
        renderAll();
        toast("Workspace restored: " + ws.clients.length + (ws.clients.length === 1 ? " client." : " clients."));
      });
    }).catch(function () {
      toast("That file could not be read.");
    }).then(function () {
      byId("restoreInput").value = "";
    });
  }

  function resetWorkspace() {
    askConfirm({
      title: "Delete all workspace data?",
      text: "Every client, comment and import is removed from this browser. This cannot be undone unless you backed up first.",
      ok: "Delete everything",
      danger: true
    }, function () {
      Store.clearAll();
      ws = Store.defaultWorkspace();
      ws.clients.push(Store.presetClient("plumbing"));
      ws.activeClientId = ws.clients[0].id;
      Store.save(ws);
      renderAll();
      toast("Workspace reset. The plumbing sample is back.");
    });
  }

  /* ---------------- modals ---------------- */

  function anyModalOpen() {
    return !!document.querySelector(".modal:not([hidden])");
  }

  function openModal(el) {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add("is-modal");
    var panel = el.querySelector(".modal__panel");
    if (panel) setTimeout(function () { panel.focus(); }, 20);
  }

  function closeModal(el) {
    el.hidden = true;
    if (!anyModalOpen()) document.body.classList.remove("is-modal");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  function askConfirm(options, onOk) {
    byId("confirmTitle").textContent = options.title;
    byId("confirmText").textContent = options.text;
    var ok = byId("confirmOk");
    ok.textContent = options.ok || "Continue";
    ok.classList.toggle("btn--danger", !!options.danger);
    ok.classList.toggle("btn--primary", !options.danger);
    confirmHandler = onOk;
    openModal(byId("confirmModal"));
    ok.focus();
  }

  /* ---------------- license panel ---------------- */

  var licPeriod = "monthly";

  function renderPlans() {
    var box = byId("planCards");
    box.innerHTML = Lic.planList().map(function (plan) {
      var price = licPeriod === "annual" ? plan.annualPerMonth : plan.monthly;
      var sub = licPeriod === "annual" ? "$" + plan.annual + " billed once a year" : "billed monthly";
      var url = Lic.checkoutUrl(plan.id, licPeriod);
      var cta = url
        ? '<a class="btn btn--primary btn--sm btn--block" href="' + C.esc(url) + '" target="_blank" rel="noopener">Subscribe</a>'
        : '<button class="btn btn--primary btn--sm btn--block" type="button" data-plan="' + plan.id + '">Start free trial</button>';
      return '<article class="plan-card' + (plan.id === preferredPlan ? " is-picked" : "") + '" data-plan-card="' + plan.id + '">' +
        '<p class="plan-card__name">' + C.esc(plan.name) + "</p>" +
        '<p class="plan-card__price"><b>$' + price + "</b><span>/month</span></p>" +
        '<p class="plan-card__sub">' + C.esc(sub) + "</p>" +
        '<p class="plan-card__clients">' + plan.clients + " client reports</p>" +
        cta +
        "</article>";
    }).join("");
  }

  function setLicenseStatus(message, tone) {
    var el = byId("licenseStatus");
    el.textContent = message || "";
    el.setAttribute("data-tone", tone || "");
  }

  /* The one-time Founding Lifetime offer at the top of the plan panel. Hidden
     for a licensed workspace (a lifetime key looks like a Freelancer key, so the
     panel cannot tell the two apart and must not re-offer what was bought) and
     while config.js has no link. */
  function renderFounding() {
    var box = byId("foundingOffer");
    if (!box) return;
    var offer = Lic.foundingOffer ? Lic.foundingOffer() : null;
    var status = Lic.status(ws);
    if (!offer || !offer.checkout || status.licensed) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    byId("foundingPrice").textContent = "$" + offer.price;
    byId("foundingClients").textContent = offer.clients;
    byId("foundingSpots").textContent = offer.spots || 30;
    var cta = byId("foundingCta");
    cta.textContent = "Get lifetime access for $" + offer.price;
    cta.setAttribute("href", offer.checkout);
    cta.setAttribute("target", "_blank");
    cta.setAttribute("rel", "noopener");
  }

  function renderLicenseState() {
    var status = Lic.status(ws);
    var current = byId("licenseCurrent");
    var lede = byId("licenseLede");

    if (status.licensed) {
      lede.textContent = "This browser is licensed to " + status.planName + " for up to " + status.limit + " clients. Exported PDFs carry no Reportly badge.";
      current.hidden = false;
      var planCfg = Lic.planConfig(status.plan);
      var expires = status.license.expiresAt
        ? "Renews or ends " + status.license.expiresAt.slice(0, 10)
        : planCfg && planCfg.once ? "One-time purchase \u00b7 no renewal" : "No expiry reported";
      current.innerHTML =
        '<div class="license-current__row"><span>Plan</span><b>' + C.esc(status.planName) + "</b></div>" +
        '<div class="license-current__row"><span>Key</span><b>' + C.esc(status.license.displayKey || status.license.key) + "</b></div>" +
        '<div class="license-current__row"><span>Status</span><b>' + C.esc(expires) + "</b></div>" +
        '<button class="link-btn" type="button" id="deactivateBtn">Remove the license from this browser</button>';
    } else {
      current.hidden = true;
      current.innerHTML = "";
      lede.textContent = status.trialActive
        ? "The free trial covers every feature for " + status.daysLeft + (status.daysLeft === 1 ? " more day" : " more days") +
          " and up to " + CFG.trial.clients + " clients. A license raises the limit and removes the small badge from exported PDFs."
        : "The free version keeps one client. A license adds client slots and removes the small badge from exported PDFs.";
    }

    var portal = byId("portalLink");
    var portalHint = byId("portalHint");
    if (Lic.portalUrl()) {
      portal.href = Lic.portalUrl();
      portal.hidden = false;
      portalHint.textContent = "Receipts, card updates and cancellation are handled by Polar.";
    } else {
      portal.hidden = true;
      portalHint.textContent = Lic.configured()
        ? "Receipts, card updates and cancellation are handled by Polar; the link is in your purchase email."
        : "Receipts, card updates and cancellation open here once checkout is connected.";
    }

    renderFounding();
  }

  function openLicense(context) {
    renderPlans();
    renderLicenseState();
    var status = Lic.status(ws);
    if (context === "limit") {
      var where = status.licensed ? status.planName + " plan" : status.trialActive ? "free trial" : "free version";
      byId("licenseLede").textContent = ws.clients.length > status.limit
        ? "This workspace holds " + ws.clients.length + " clients, and the " + where + " covers " + status.limit +
          ". Remove the extras or pick a larger plan; nothing is deleted for you."
        : "You have used all " + status.limit + " client slots on the " + where +
          ". A license adds more slots; existing clients stay as they are.";
    }
    byId("licenseStatus").textContent = "";
    openModal(byId("licenseModal"));
  }

  function submitLicense(event) {
    event.preventDefault();
    var key = byId("licenseKey").value.trim();
    var button = byId("licenseSubmit");
    if (!key) {
      setLicenseStatus("Paste the license key from your purchase email.", "error");
      byId("licenseKey").focus();
      return;
    }
    button.disabled = true;
    setLicenseStatus("Checking the key with Polar\u2026", "");
    Lic.activate(key).then(function (result) {
      button.disabled = false;
      if (!result.ok) {
        setLicenseStatus(result.message, "error");
        return;
      }
      ws.license = result.license;
      saveNow();
      renderAll();
      renderLicenseState();
      byId("licenseKey").value = "";
      setLicenseStatus(result.message, "ok");
      if (ws.clients.length > Lic.status(ws).limit) {
        toast(result.message + " This workspace has " + ws.clients.length + " clients; remove the extras or pick a larger plan.");
      } else {
        toast(result.message);
      }
    });
  }

  function deactivateLicense() {
    var license = ws.license;
    if (!license) return;
    Lic.deactivate(license).then(function () {
      ws.license = null;
      saveNow();
      renderAll();
      renderLicenseState();
      setLicenseStatus("The license was removed from this browser. You can activate it again any time.", "ok");
      toast("License removed from this browser.");
    });
  }

  /* ---------------- panel ---------------- */

  function openPanel() {
    byId("panelBody").classList.remove("is-collapsed");
    byId("panelToggle").setAttribute("aria-expanded", "true");
    byId("panelToggle").textContent = "Done";
  }

  /* ---------------- bindings ---------------- */

  function bind() {
    byId("clientList").addEventListener("click", function (event) {
      var row = event.target.closest(".client-row");
      if (row) selectClient(row.getAttribute("data-id"));
    });

    byId("addClient").addEventListener("click", addClient);

    byId("report").addEventListener("click", function (event) {
      var action = event.target.closest("[data-action]");
      if (action && action.getAttribute("data-action") === "add") {
        addClient();
        return;
      }
      var sample = event.target.closest("[data-sample]");
      if (!sample) return;
      if (Store.activeClient(ws)) {
        applyPreset(sample.getAttribute("data-sample"));
        return;
      }
      if (ws.clients.length >= Lic.status(ws).limit) {
        openLicense("limit");
        return;
      }
      var preset = C.preset(sample.getAttribute("data-sample"));
      var client = Store.presetClient(preset.id);
      ws.clients.push(client);
      ws.activeClientId = client.id;
      saveNow();
      renderAll();
    });

    byId("clientName").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      client.name = event.target.value;
      touch(client);
      renderClientList();
      renderReport();
      scheduleSave();
    });

    byId("agencyName").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      client.agency = event.target.value;
      touch(client);
      renderClientList();
      renderReport();
      scheduleSave();
    });

    byId("agencyContact").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      client.contact = event.target.value;
      touch(client);
      renderReport();
      scheduleSave();
    });

    byId("agencySite").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      client.site = event.target.value;
      touch(client);
      renderReport();
      scheduleSave();
    });

    byId("reportLang").addEventListener("change", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      var next = C.languages.indexOf(event.target.value) >= 0 ? event.target.value : "en";
      client.lang = next;
      /* A summary the app wrote follows the report language; one the user typed
         stays exactly as typed. */
      Object.keys(client.autoComments || {}).forEach(function (month) {
        if (client.autoComments[month]) delete client.comments[month];
      });
      ensureAutoComment(client);
      byId("comment").value = client.comments[client.month] || "";
      updateCounter();
      touch(client);
      saveNow();
      renderAll();
      toast("Report labels and the auto summary switched to " + C.languageLabel(next) + ". The app stays in English.");
    });

    byId("commentAuto").addEventListener("click", regenerateComment);

    byId("comment").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      if (event.target.value.trim()) client.comments[client.month] = event.target.value;
      else delete client.comments[client.month];
      client.autoComments = client.autoComments || {};
      client.autoComments[client.month] = false;
      byId("commentAuto").setAttribute("aria-pressed", "false");
      byId("commentAutoLabel").textContent = "Your own words";
      updateCounter();
      renderReport();
      scheduleSave();
      clearTimeout(bind._a);
      bind._a = setTimeout(function () { announce("Commentary saved."); }, 900);
    });

    byId("reportMonth").addEventListener("change", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      var value = event.target.value;
      if (C.months.indexOf(value) < 0) {
        event.target.value = client.month;
        toast("Pick a month between January 2025 and December 2026.");
        return;
      }
      client.month = value;
      touch(client);
      byId("comment").value = client.comments[value] || "";
      byId("commentMonth").textContent = C.monthLabel(value);
      updateCounter();
      saveNow();
      renderAll();
    });

    byId("brandColor").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      var hex = C.normalizeHex(event.target.value);
      if (!hex) return;
      client.color = hex;
      byId("brandHex").value = hex.toUpperCase();
      touch(client);
      renderReport();
      renderClientList();
      scheduleSave();
    });

    byId("brandHex").addEventListener("input", function (event) {
      var client = Store.activeClient(ws);
      if (!client) return;
      var hex = C.normalizeHex(event.target.value);
      if (hex) {
        client.color = hex;
        byId("brandColor").value = hex;
        event.target.removeAttribute("aria-invalid");
        touch(client);
        renderReport();
        renderClientList();
        scheduleSave();
      } else {
        event.target.setAttribute("aria-invalid", "true");
      }
    });

    byId("brandHex").addEventListener("blur", function (event) {
      var client = Store.activeClient(ws);
      var hex = C.normalizeHex(event.target.value);
      event.target.value = (hex || (client ? client.color : "#1746b0")).toUpperCase();
      event.target.removeAttribute("aria-invalid");
    });

    Array.prototype.forEach.call(document.querySelectorAll(".swatches button"), function (btn) {
      btn.addEventListener("click", function () {
        var client = Store.activeClient(ws);
        if (!client) return;
        var hex = C.normalizeHex(btn.getAttribute("data-color"));
        if (!hex) return;
        client.color = hex;
        byId("brandColor").value = hex;
        byId("brandHex").value = hex.toUpperCase();
        touch(client);
        renderReport();
        renderClientList();
        scheduleSave();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll(".preset-btn"), function (btn) {
      btn.addEventListener("click", function () { applyPreset(btn.getAttribute("data-preset")); });
    });

    var dropzone = byId("dropzone");
    var fileInput = byId("csvInput");
    fileInput.addEventListener("change", function (event) {
      var files = event.target.files;
      if (files && files.length) importFiles(files, false);
      event.target.value = "";
    });
    ["dragenter", "dragover"].forEach(function (type) {
      dropzone.addEventListener(type, function (event) { event.preventDefault(); dropzone.classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (type) {
      dropzone.addEventListener(type, function (event) { event.preventDefault(); dropzone.classList.remove("is-over"); });
    });
    dropzone.addEventListener("drop", function (event) {
      var files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) importFiles(files, false);
    });
    dropzone.addEventListener("click", function () { fileInput.click(); });

    byId("prevCsvInput").addEventListener("change", function (event) {
      var files = event.target.files;
      if (files && files.length) importFiles(files, true);
      event.target.value = "";
    });

    byId("clearPrev").addEventListener("click", function () {
      var client = Store.activeClient(ws);
      if (!client || client.source.kind !== "csv") return;
      client.source.prev = { queries: null, pages: null };
      touch(client);
      saveNow();
      renderAll();
      toast("Comparison removed.");
    });

    byId("downloadSample").addEventListener("click", downloadSample);

    byId("resetData").addEventListener("click", function () {
      var client = Store.activeClient(ws);
      if (!client) return;
      askConfirm({
        title: "Go back to the sample data?",
        text: "The imported CSV for this client is removed from this browser. The client name, logo and monthly notes stay.",
        ok: "Use sample data",
        danger: false
      }, function () {
        client.source = { kind: "preset", presetId: "plumbing" };
        client.autoComments = {};
        touch(client);
        saveNow();
        renderAll();
        toast("Sample data restored.");
      });
    });

    byId("logoPick").addEventListener("click", function () { byId("logoInput").click(); });
    byId("logoInput").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      fileToLogo(file).then(function (dataUrl) {
        var client = Store.activeClient(ws);
        if (!client) return;
        client.logo = dataUrl;
        touch(client);
        saveNow();
        renderActiveClient();
        renderReport();
        toast("Logo added.");
      }).catch(function (err) {
        toast(err.message);
      });
    });
    byId("logoClear").addEventListener("click", function () {
      var client = Store.activeClient(ws);
      if (!client) return;
      client.logo = "";
      touch(client);
      saveNow();
      renderActiveClient();
      renderReport();
      toast("Logo removed. The report uses your initials.");
    });

    byId("exportPdfTop").addEventListener("click", exportPdf);
    byId("mobileExport").addEventListener("click", exportPdf);
    byId("exportHtmlTop").addEventListener("click", exportInteractive);

    byId("backupBtn").addEventListener("click", backupWorkspace);
    byId("backupBtn2").addEventListener("click", backupWorkspace);
    byId("restoreBtn").addEventListener("click", function () { byId("restoreInput").click(); });
    byId("restoreBtn2").addEventListener("click", function () { byId("restoreInput").click(); });
    byId("restoreInput").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (file) restoreWorkspace(file);
    });
    byId("resetWorkspace").addEventListener("click", resetWorkspace);

    byId("licenseBtn").addEventListener("click", function () { openLicense("manual"); });
    byId("trialPill").addEventListener("click", function () { openLicense("manual"); });
    byId("licenseClose").addEventListener("click", function () { closeModal(byId("licenseModal")); });
    byId("licenseModal").addEventListener("click", function (event) {
      if (event.target.getAttribute("data-close") === "license") closeModal(byId("licenseModal"));
      var planBtn = event.target.closest("[data-plan]");
      if (planBtn) {
        preferredPlan = planBtn.getAttribute("data-plan");
        closeModal(byId("licenseModal"));
        var status = Lic.status(ws);
        toast(status.trialActive
          ? "Checkout is not connected yet, so the trial is open: " + status.daysLeft + (status.daysLeft === 1 ? " day" : " days") + " left, no card."
          : "Checkout is not connected yet. Your saved clients stay available.");
      }
    });
    byId("licenseForm").addEventListener("submit", submitLicense);
    byId("licenseModal").addEventListener("click", function (event) {
      if (event.target && event.target.id === "deactivateBtn") deactivateLicense();
    });

    byId("licMonthly").addEventListener("click", function () {
      licPeriod = "monthly";
      byId("licMonthly").setAttribute("aria-pressed", "true");
      byId("licAnnual").setAttribute("aria-pressed", "false");
      renderPlans();
    });
    byId("licAnnual").addEventListener("click", function () {
      licPeriod = "annual";
      byId("licMonthly").setAttribute("aria-pressed", "false");
      byId("licAnnual").setAttribute("aria-pressed", "true");
      renderPlans();
    });

    byId("confirmCancel").addEventListener("click", function () { confirmHandler = null; closeModal(byId("confirmModal")); });
    byId("confirmClose").addEventListener("click", function () { confirmHandler = null; closeModal(byId("confirmModal")); });
    byId("confirmModal").addEventListener("click", function (event) {
      if (event.target.getAttribute("data-close") === "confirm") {
        confirmHandler = null;
        closeModal(byId("confirmModal"));
      }
    });
    byId("confirmOk").addEventListener("click", function () {
      var handler = confirmHandler;
      confirmHandler = null;
      closeModal(byId("confirmModal"));
      if (handler) handler();
    });

    byId("panelToggle").addEventListener("click", function () {
      var toggle = byId("panelToggle");
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      toggle.textContent = open ? "Edit" : "Done";
      byId("panelBody").classList.toggle("is-collapsed", open);
    });
    byId("mobileEdit").addEventListener("click", function () {
      openPanel();
      byId("panel").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (!byId("confirmModal").hidden) { confirmHandler = null; closeModal(byId("confirmModal")); return; }
      if (!byId("licenseModal").hidden) closeModal(byId("licenseModal"));
    });

    window.addEventListener("beforeprint", function () {
      var client = Store.activeClient(ws);
      if (client) document.title = (client.name || "Client") + " - " + (C.monthLabel(client.month) || "") + " SEO report";
    });
    window.addEventListener("afterprint", function () {
      document.title = "Report builder - Reportly";
    });
  }

  function exportPdf() {
    var client = Store.activeClient(ws);
    if (!client) { toast("Add a client first."); return; }
    window.print();
  }

  /* The interactive export is one finished HTML file: no server, no login, no
     request when the client opens it. */
  function exportInteractive() {
    var client = Store.activeClient(ws);
    if (!client) { toast("Add a client first."); return; }
    ensureAutoComment(client);
    var html = C.interactiveHtml(client, { badge: Lic.status(ws).badge, lang: client.lang });
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, "reportly-" + C.slug(client.name) + "-" + client.month + ".html");
    toast("Interactive report downloaded \u00b7 one file, opens offline in any browser.");
    announce("Interactive HTML report downloaded.");
  }

  function fileToLogo(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        reject(new Error("Use a PNG, JPG or WebP image."));
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        reject(new Error("That image is larger than 2 MB."));
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 240;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("That image could not be read."));
      };
      img.src = url;
    });
  }

  /* ---------------- boot ---------------- */

  /* Arriving from the free quick-win finder: the CSV the visitor dropped there
     is waiting in this tab's sessionStorage, so the report opens with their own
     numbers instead of the sample. Only applied to an untouched sample client,
     so a real workspace is never overwritten. */
  function applyHandoff() {
    var params = new URLSearchParams(window.location.search);
    if (params.get("from") !== "quickwins") return false;
    var raw = null;
    try {
      raw = JSON.parse(window.sessionStorage.getItem("reportly.handoff.csv") || "null");
      window.sessionStorage.removeItem("reportly.handoff.csv");
    } catch (err) {
      raw = null;
    }
    if (!raw || !raw.length) return false;
    var client = Store.activeClient(ws);
    if (!client || !client.source || client.source.kind !== "preset") return false;
    var files = [];
    raw.forEach(function (item) {
      if (!item || typeof item.text !== "string" || !item.text.length) return;
      files.push(new File([item.text], item.name || "search-console.csv", { type: "text/csv" }));
    });
    if (!files.length) return false;
    importFiles(files, false);
    window.setTimeout(function () {
      toast("Your CSV is in the report. Set the client name on the left, then Export PDF.");
    }, 1600);
    return true;
  }

  /* ?import=1 from the landing hero: open the edit panel and point at the drop
     zone, so "test with my CSV" is two taps on a phone instead of a hunt. */
  function focusImport() {
    var params = new URLSearchParams(window.location.search);
    if (params.get("import") !== "1") return;
    window.setTimeout(function () {
      var body = byId("panelBody");
      if (body && body.classList.contains("is-collapsed")) openPanel();
      var zone = byId("dropzone");
      if (!zone) return;
      var rect = zone.getBoundingClientRect();
      var visible = rect.top >= 0 && rect.bottom <= (window.innerHeight || 0);
      if (!visible && zone.scrollIntoView) zone.scrollIntoView({ behavior: "smooth", block: "center" });
      if (zone.focus) zone.focus({ preventScroll: true });
    }, 120);
  }

  function seedInitial() {
    if (!ws.clients.length) {
      var client = Store.presetClient("plumbing");
      ws.clients.push(client);
      ws.activeClientId = client.id;
    }
  }

  function applyUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var plan = params.get("plan");
    if (plan && Lic.planConfig(plan)) preferredPlan = plan;

    var presetId = params.get("preset");
    if (!presetId || !C.preset(presetId)) return;
    var match = null;
    ws.clients.forEach(function (client) {
      if (client.source.kind === "preset" && client.source.presetId === presetId) match = client;
    });
    if (match) {
      ws.activeClientId = match.id;
      return;
    }
    var status = Lic.status(ws);
    if (ws.clients.length >= status.limit) return;
    var client = Store.presetClient(presetId);
    ws.clients.push(client);
    ws.activeClientId = client.id;
  }

  function boot() {
    ws = Store.load();
    if (!ws) {
      ws = Store.defaultWorkspace();
      seedInitial();
    }
    if (!ws.trialStartedAt) ws.trialStartedAt = Store.nowIso();
    if (!ws.activeClientId && ws.clients.length) ws.activeClientId = ws.clients[0].id;

    bind();
    applyUrlParams();
    saveNow();
    renderAll();
    if (!applyHandoff()) focusImport();

    if (!Store.save(ws)) {
      toast("This browser is blocking local storage. Your work will not be saved between visits.");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
