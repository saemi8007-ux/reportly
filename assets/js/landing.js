/* Reportly landing - navigation, billing toggle, and pricing buttons.
   Checkout links come from assets/js/config.js. While they are empty the
   buttons point at the free trial in the app, so no link is ever broken. */
(function () {
  "use strict";

  var CFG = window.REPORTLY_CONFIG || {};

  /* ---- Mobile navigation ---- */
  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");

  function setNav(open) {
    if (!toggle || !links) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    links.classList.toggle("is-open", open);
  }

  if (toggle && links) {
    toggle.addEventListener("click", function () {
      setNav(toggle.getAttribute("aria-expanded") !== "true");
    });
    links.addEventListener("click", function (event) {
      if (event.target.closest("a")) setNav(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setNav(false);
        toggle.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 980) setNav(false);
    });
  }

  /* ---- Checkout links ---- */
  function checkoutUrl(plan, period) {
    var plans = CFG.polar && CFG.polar.plans;
    if (!plans || !plans[plan] || !plans[plan].checkout) return "";
    var c = plans[plan].checkout;
    var url = period === "once" ? c.once : period === "annual" ? c.annual : c.monthly;
    return typeof url === "string" ? url.trim() : "";
  }

  /* data-checkout="freelancer-monthly" follows the monthly/annual toggle;
     data-checkout="founding-once" always uses the one-time link. */
  function wireCheckout(period) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-checkout]"), function (el) {
      var key = el.getAttribute("data-checkout") || "";
      var parts = key.split("-");
      var plan = parts[0];
      var usePeriod = parts[1] === "once" ? "once" : period;
      var url = checkoutUrl(plan, usePeriod);
      if (url) {
        el.setAttribute("href", url);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener");
        setLabel(el, el.getAttribute("data-checkout-label") || "Subscribe");
      } else {
        el.setAttribute("href", "app/index.html?plan=" + plan);
        el.removeAttribute("target");
        el.removeAttribute("rel");
        setLabel(el, el.getAttribute("data-cta") || "Start free trial");
      }
    });
  }

  /* Links that carry an icon keep it: only [data-checkout-text] changes. */
  function setLabel(el, text) {
    var label = el.querySelector("[data-checkout-text]");
    if (label) label.textContent = text;
    else el.textContent = text;
  }

  /* ---- Monthly / annual pricing ---- */
  var monthlyBtn = document.getElementById("billMonthly");
  var annualBtn = document.getElementById("billAnnual");
  var prices = Array.prototype.slice.call(document.querySelectorAll(".tier__price b"));
  var perLines = Array.prototype.slice.call(document.querySelectorAll("[data-per]"));

  function setBilling(mode) {
    var annual = mode === "annual";
    if (monthlyBtn) monthlyBtn.setAttribute("aria-pressed", annual ? "false" : "true");
    if (annualBtn) annualBtn.setAttribute("aria-pressed", annual ? "true" : "false");
    prices.forEach(function (el) {
      var value = annual ? el.getAttribute("data-annual") : el.getAttribute("data-price");
      if (value) el.textContent = "$" + value;
    });
    perLines.forEach(function (el) {
      var tier = el.closest(".tier");
      var price = tier ? tier.querySelector("[data-annual-total]") : null;
      if (annual && price) {
        el.textContent = "$" + price.getAttribute("data-annual-total") + " billed once a year.";
      } else {
        el.textContent = "Billed monthly. Cancel any time.";
      }
    });
    wireCheckout(annual ? "annual" : "monthly");
  }

  if (monthlyBtn && annualBtn) {
    monthlyBtn.addEventListener("click", function () { setBilling("monthly"); });
    annualBtn.addEventListener("click", function () { setBilling("annual"); });
    setBilling("monthly");
  } else {
    wireCheckout("monthly");
  }

  /* ---- Support address from config ---- */
  if (CFG.supportEmail) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-support]"), function (el) {
      el.textContent = CFG.supportEmail;
      el.setAttribute("href", "mailto:" + CFG.supportEmail);
    });
  }
})();
