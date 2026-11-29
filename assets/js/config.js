/* Reportly - central configuration.
 *
 * Everything that connects the site to Polar lives in this file. Paste the
 * values below as each product goes live and the landing page prices, the
 * in-app upgrade panel and the license check all follow - no other file needs
 * to change.
 *
 *   organizationId      Polar organization ID (the UUID Polar shows in Settings)
 *   customerPortalUrl   The customer portal link shown in "Manage subscription"
 *   plans.*.checkout.monthly / .annual
 *                       Checkout links for each plan and billing period
 *   plans.founding.checkout.once
 *                       Checkout link for the one-time Founding Lifetime offer
 *   plans.*.benefitId   License-key benefit ID for the plan, so a validated key
 *                       can be mapped back to a plan (Starter / Freelancer / Studio)
 *
 * Live now: organization, the customer portal, the Freelancer ($29/mo,
 * 10 clients) monthly checkout with its license-key benefit, and the
 * Founding Lifetime product ($69 once, 10 clients, first 30 spots). Starter,
 * Studio and the annual prices are still empty, so those buttons fall back to
 * the free trial.
 *
 * The Founding Lifetime product in Polar carries the same license-key benefit
 * as Freelancer (one "Reportly Pro" key, 10 clients), so a lifetime key unlocks
 * 10 client slots and is listed under Freelancer in the app. Give the lifetime
 * product its own license-key benefit in Polar and paste its ID into
 * plans.founding.benefitId to label it "Founding Lifetime" instead.
 *
 * Until those are filled in, the site behaves as a free trial: every pricing
 * button opens the app, and the license panel explains that checkout is not
 * connected yet. Nothing breaks, and no broken link points outside the site.
 */
window.REPORTLY_CONFIG = {
  version: "1.0.0",

  /* Shown in the footer, on the legal pages and in the app's help lines. */
  supportEmail: "saemi8007@gmail.com",

  polar: {
    organizationId: "3703f1e6-a7ff-4b73-b2a1-d24f030803bf",
    customerPortalUrl: "https://polar.sh/reportly/portal",

    /* Public customer-portal endpoints. Safe to call from a browser. */
    api: {
      validate: "https://api.polar.sh/v1/customer-portal/license-keys/validate",
      activate: "https://api.polar.sh/v1/customer-portal/license-keys/activate",
      deactivate: "https://api.polar.sh/v1/customer-portal/license-keys/deactivate"
    },

    plans: {
      starter: {
        name: "Starter",
        clients: 3,
        benefitId: "",
        checkout: { monthly: "", annual: "" }
      },
      freelancer: {
        name: "Freelancer",
        clients: 10,
        benefitId: "bef66b06-f9b2-4a6d-b150-33ebf60d0e79",
        checkout: {
          monthly: "https://buy.polar.sh/polar_cl_tgbUS1gqGyTDtC0WLZSZQVcifcrHbrtOCh1x63zySjF",
          annual: ""
        }
      },
      studio: {
        name: "Studio",
        clients: 30,
        benefitId: "",
        checkout: { monthly: "", annual: "" }
      },
      /* One-time offer: same 10 client slots, paid once. */
      founding: {
        name: "Founding Lifetime",
        clients: 10,
        once: true,
        benefitId: "",
        checkout: {
          once: "https://buy.polar.sh/polar_cl_LFRpgtH4C51ICnloRKdg4tu3qCNQBQ1a7PBxi3pb8ib"
        }
      }
    }
  },

  /* Prices are display-only; Polar is the source of truth at checkout. */
  pricing: {
    starter: { monthly: 19, annual: 190, annualPerMonth: 16 },
    freelancer: { monthly: 29, annual: 290, annualPerMonth: 24 },
    studio: { monthly: 49, annual: 490, annualPerMonth: 41 },
    /* One-time price and the size of the founding cohort. The site never prints
       a remaining count: Polar does not meter sales of this product, so any
       "N left" figure would be invented. */
    founding: { once: 69, spots: 30 }
  },

  trial: {
    days: 14,
    /* Client slots during the trial (matches Starter, so everything can be tested). */
    clients: 3,
    /* Client slots after the trial ends, without a license. */
    freeClients: 1,
    /* Add "Made with Reportly" to exported PDFs while unlicensed. */
    badge: true
  },

  storage: {
    key: "reportly.workspace.v1",
    snapshotKey: "reportly.workspace.snapshot.v1",
    schema: 1
  }
};
