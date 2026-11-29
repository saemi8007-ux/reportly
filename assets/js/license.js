/* Reportly - licensing and trial state.
 *
 * The app is a static site, so license checks happen in the browser against
 * Polar's public customer-portal endpoints. A validated key is stored with the
 * workspace; the workspace itself never leaves the browser.
 */
window.ReportlyLicense = (function () {
  "use strict";

  var CFG = window.REPORTLY_CONFIG;
  var POLAR = CFG.polar;

  function now() { return Date.now(); }

  function planConfig(planId) { return planId && POLAR.plans[planId] ? POLAR.plans[planId] : null; }

  function planList() {
    return ["starter", "freelancer", "studio"].map(function (id) {
      var plan = POLAR.plans[id];
      var price = CFG.pricing[id];
      return {
        id: id,
        name: plan.name,
        clients: plan.clients,
        monthly: price.monthly,
        annual: price.annual,
        annualPerMonth: price.annualPerMonth,
        checkout: plan.checkout
      };
    });
  }

  function checkoutUrl(planId, period) {
    var plan = planConfig(planId);
    if (!plan) return "";
    var c = plan.checkout;
    var url = period === "once" ? c.once : period === "annual" ? c.annual : c.monthly;
    return typeof url === "string" ? url.trim() : "";
  }

  /* The one-time Founding Lifetime offer, for the plan panel's offer strip. */
  function foundingOffer() {
    var plan = planConfig("founding");
    var price = CFG.pricing && CFG.pricing.founding;
    if (!plan || !price) return null;
    return {
      id: "founding",
      name: plan.name,
      clients: plan.clients,
      price: price.once,
      spots: price.spots || 0,
      checkout: checkoutUrl("founding", "once")
    };
  }

  function portalUrl() {
    return typeof POLAR.customerPortalUrl === "string" ? POLAR.customerPortalUrl.trim() : "";
  }

  function configured() {
    return !!POLAR.organizationId;
  }

  function licenseActive(license) {
    if (!license || license.status !== "granted") return false;
    if (!license.expiresAt) return true;
    return Date.parse(license.expiresAt) > now();
  }

  function status(ws) {
    var license = ws && ws.license ? ws.license : null;
    var licensed = licenseActive(license);
    var plan = licensed ? planConfig(license.plan) : null;
    var trialDays = CFG.trial.days;
    var trialMs = trialDays * 24 * 60 * 60 * 1000;
    var started = ws && ws.trialStartedAt ? Date.parse(ws.trialStartedAt) : now();
    if (!isFinite(started)) started = now();
    var endsAt = started + trialMs;
    var daysLeft = Math.max(0, Math.ceil((endsAt - now()) / (24 * 60 * 60 * 1000)));
    var trialActive = daysLeft > 0;

    var limit = licensed ? plan.clients : trialActive ? CFG.trial.clients : CFG.trial.freeClients;
    var kind = licensed ? "licensed" : trialActive ? "trial" : "free";

    var label;
    if (licensed) label = plan.name + " \u00b7 " + plan.clients + " clients";
    else if (trialActive) label = "Free trial \u00b7 " + daysLeft + (daysLeft === 1 ? " day" : " days") + " left";
    else label = "Free \u00b7 " + CFG.trial.freeClients + " client";

    var tier = licensed ? "ok" : trialActive ? (daysLeft <= 3 ? "low" : "trial") : "ended";

    return {
      licensed: licensed,
      license: license,
      plan: licensed ? license.plan : "",
      planName: plan ? plan.name : "",
      kind: kind,
      limit: limit,
      daysLeft: daysLeft,
      trialActive: trialActive,
      trialEndsAt: new Date(endsAt).toISOString(),
      label: label,
      tier: tier,
      badge: !licensed && CFG.trial.badge
    };
  }

  function failure(code, message) {
    return { ok: false, code: code, message: message };
  }

  function request(url, body) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 10000) : null;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) {}
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function planForBenefit(benefitId) {
    if (!benefitId) return "";
    var found = "";
    Object.keys(POLAR.plans).forEach(function (id) {
      var plan = POLAR.plans[id];
      if (plan.benefitId && plan.benefitId === benefitId) found = id;
    });
    return found;
  }

  /* Validates a key with Polar, registers this device as an activation, and
     returns the license record for the workspace. */
  function activate(rawKey) {
    var key = String(rawKey || "").trim();
    if (!key) return Promise.resolve(failure("empty", "Paste the license key from your purchase email."));
    if (!configured()) {
      return Promise.resolve(failure("not_configured", "License checks are switched off in this build. Your free trial keeps working, and the key can be added once checkout is connected."));
    }

    var payload = { key: key, organization_id: POLAR.organizationId };

    return request(POLAR.api.validate, payload).then(function (res) {
      if (res.status === 404) {
        return failure("invalid", "That key was not found, or it has been revoked or expired.");
      }
      if (!res.ok) {
        var detail = res.data && (res.data.detail || res.data.error);
        return failure("server", "The license server answered with an error" + (detail ? ": " + detail : "") + ".");
      }
      var data = res.data || {};
      if (data.status !== "granted") {
        return failure("invalid", "That key is not active.");
      }
      if (data.expires_at && Date.parse(data.expires_at) <= now()) {
        return failure("expired", "That license expired on " + data.expires_at.slice(0, 10) + ".");
      }
      var planId = planForBenefit(data.benefit_id);
      if (!planId) {
        return failure("plan_unmapped", "The key is valid, but this build has no plan linked to it yet. Reply to your receipt and we will connect it.");
      }

      return request(POLAR.api.activate, {
        key: key,
        organization_id: POLAR.organizationId,
        label: "Reportly web app"
      }).then(function (act) {
        if (act.status === 400) {
          var detail = act.data && (act.data.detail || act.data.error);
          return failure("activation_limit", detail || "This license is already active on the maximum number of devices.");
        }
        var record = {
          key: key,
          displayKey: data.display_key || key,
          status: "granted",
          plan: planId,
          benefitId: data.benefit_id || "",
          expiresAt: data.expires_at || null,
          validatedAt: new Date().toISOString(),
          activationId: act.ok && act.data && act.data.id ? act.data.id : ""
        };
        return { ok: true, license: record, message: planConfig(planId).name + " unlocked on this browser." };
      });
    }).catch(function () {
      return failure("offline", "Could not reach the license server. Check your connection and try again.");
    });
  }

  function deactivate(license) {
    if (!license || !configured() || !license.activationId) {
      return Promise.resolve({ ok: true });
    }
    return request(POLAR.api.deactivate, {
      key: license.key,
      organization_id: POLAR.organizationId,
      activation_id: license.activationId
    }).then(function () {
      return { ok: true };
    }).catch(function () {
      return { ok: false };
    });
  }

  return {
    status: status,
    activate: activate,
    deactivate: deactivate,
    planList: planList,
    planConfig: planConfig,
    checkoutUrl: checkoutUrl,
    foundingOffer: foundingOffer,
    portalUrl: portalUrl,
    configured: configured,
    licenseActive: licenseActive
  };
})();
