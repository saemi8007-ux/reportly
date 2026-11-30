/* Reportly - the free quick-win finder. One CSV in, the ten queries between
   average positions 4 and 15 with the most impressions out. Everything runs in
   this page: the file is read with FileReader and never sent anywhere. */
(function () {
  "use strict";

  var C = window.REPORTLY.core;
  var state = { lists: [], kinds: [], names: [], raw: [] };

  function byId(id) { return document.getElementById(id); }

  function fmt(n) { return C.fmtInt(n); }

  function setStatus(message, isError) {
    var box = byId("fwStatus");
    box.classList.toggle("is-error", !!isError);
    box.classList.toggle("is-loaded", !isError && !!message && state.lists.length > 0);
    byId("fwStatusText").innerHTML = message;
  }

  /* ---- pick the rows that count as quick wins ---- */

  function collect(parsed) {
    parsed.forEach(function (set) {
      state.lists.push({ kind: set.kind, rows: set.list, name: set.name, totals: set.totals, count: set.rows });
      state.kinds.push(set.kind);
      state.names.push(set.name);
    });
  }

  function candidateRows() {
    var queries = [];
    var pages = [];
    state.lists.forEach(function (set) {
      (set.kind === "pages" ? pages : queries).push.apply(set.kind === "pages" ? pages : queries, set.rows);
    });
    return queries.length ? queries : pages;
  }

  function wins() {
    return candidateRows().filter(function (row) {
      return row.position >= 4 && row.position <= 15 && row.impressions > 0;
    }).sort(function (a, b) {
      if (b.impressions !== a.impressions) return b.impressions - a.impressions;
      return a.position - b.position;
    });
  }

  function render() {
    var all = wins();
    var top = all.slice(0, 10);
    var body = byId("fwRows");
    var results = byId("fwResults");
    var empty = byId("fwEmpty");

    body.innerHTML = top.map(function (row, i) {
      return "<tr>" +
        '<td class="wins__rank">' + (i + 1) + "</td>" +
        '<td class="wins__kw" title="' + C.esc(row.label) + '">' + C.esc(row.label) + "</td>" +
        '<td class="wins__pos">' + C.fmtPos(row.position) + "</td>" +
        "<td>" + fmt(row.impressions) + "</td>" +
        "<td>" + fmt(row.clicks) + "</td>" +
        "<td>" + C.fmtCtr(row.ctr) + "</td>" +
        "</tr>";
    }).join("");

    results.hidden = false;
    empty.hidden = top.length > 0;
    byId("fwBridge").hidden = top.length === 0;
    var kindLabel = state.kinds.indexOf("queries") >= 0 ? "Queries export" : "Pages export";
    byId("fwMeta").textContent = kindLabel + " \u00b7 " + state.names.join(" + ");

    if (!top.length) {
      empty.textContent = "No query in this export sits between positions 4 and 15 with impressions. A brand-new property often looks like this; the list fills in as impressions arrive.";
      byId("fwLede").textContent = "Nothing to rank yet, but the file was read \u2014 nothing left this tab.";
    } else {
      var impr = top.reduce(function (sum, row) { return sum + row.impressions; }, 0);
      var clicks = top.reduce(function (sum, row) { return sum + row.clicks; }, 0);
      byId("fwLede").innerHTML = "<b>" + all.length + (all.length === 1 ? " keyword" : " keywords") + "</b> in this export sit between positions 4 and 15, holding " +
        "<b>" + fmt(impr) + " impressions</b> and <b>" + fmt(clicks) + " clicks</b>. " +
        (all.length > 10 ? "The ten with the most impressions:" : "In order of impressions:");
    }
    byId("fwReset").hidden = false;
  }

  function reset() {
    state = { lists: [], kinds: [], names: [], raw: [] };
    byId("fwResults").hidden = true;
    byId("fwReset").hidden = true;
    byId("fwBridge").hidden = true;
    byId("fwRows").innerHTML = "";
    setStatus("Waiting for a file. Nothing has been sent anywhere.", false);
  }

  /* ---- files ---- */

  function handleFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    state = { lists: [], kinds: [], names: [], raw: [] };
    var errors = [];
    Promise.all(list.map(function (file) {
      return C.readFile(file).then(function (text) {
        state.raw.push({ name: file.name, text: text, size: file.size });
        return C.parseCsv(text, file.name);
      }).catch(function (err) {
        errors.push(err.message);
        return null;
      });
    })).then(function (results) {
      var parsed = results.filter(Boolean);
      if (!parsed.length) {
        reset();
        setStatus(C.esc(errors[0] || "That file could not be read."), true);
        return;
      }
      collect(parsed);
      render();
      var rows = parsed.reduce(function (sum, set) { return sum + set.rows; }, 0);
      setStatus("Read <b>" + C.esc(parsed.map(function (set) { return set.name; }).join(" + ")) + "</b> \u00b7 " +
        fmt(rows) + " rows \u00b7 in this tab, not uploaded." + (errors.length ? " One file was skipped: " + C.esc(errors[0]) : ""), false);
    }).then(function () {
      byId("fwInput").value = "";
    });
  }

  function loadSample() {
    fetch("assets/csv/sample-queries.csv").then(function (res) {
      if (!res.ok) throw new Error("The sample file could not be loaded.");
      return res.text();
    }).then(function (text) {
      var parsed = C.parseCsv(text, "sample-queries.csv");
      state = { lists: [], kinds: [], names: [], raw: [{ name: "sample-queries.csv", text: text, size: text.length }] };
      collect([parsed]);
      render();
      setStatus("Sample export loaded \u00b7 " + fmt(parsed.rows) + " rows \u00b7 synthetic data, not a real site.", false);
    }).catch(function (err) {
      setStatus(C.esc(err.message), true);
    });
  }

  function bind() {
    var drop = byId("fwDrop");
    var input = byId("fwInput");
    input.addEventListener("change", function (event) {
      handleFiles(event.target.files);
    });
    drop.addEventListener("click", function () { input.click(); });
    ["dragenter", "dragover"].forEach(function (type) {
      drop.addEventListener(type, function (event) {
        event.preventDefault();
        drop.classList.add("is-over");
      });
    });
    ["dragleave", "drop"].forEach(function (type) {
      drop.addEventListener(type, function (event) {
        event.preventDefault();
        drop.classList.remove("is-over");
      });
    });
    drop.addEventListener("drop", function (event) {
      var files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) handleFiles(files);
    });
    byId("fwSample").addEventListener("click", loadSample);
    byId("fwReset").addEventListener("click", reset);

    /* Hand the parsed CSV to the app: the file text travels in this tab's
       sessionStorage, so the report builder opens with the numbers already in
       it and still nothing is uploaded. */
    Array.prototype.forEach.call(document.querySelectorAll("[data-handoff]"), function (link) {
      link.addEventListener("click", function handoffClick() {
        var payload = (state.raw || []).filter(function (item) {
          return item && typeof item.text === "string" && item.text.length;
        });
        if (!payload.length) return;
        link.removeEventListener("click", handoffClick);
        try {
          window.sessionStorage.setItem("reportly.handoff.csv", JSON.stringify(payload));
        } catch (err) {
          link.addEventListener("click", handoffClick);
        }
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
