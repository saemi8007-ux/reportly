/* Reportly - central configuration.
 *
 * Everything that connects the site to Polar lives in this file. After the
 * products exist in the Polar dashboard, paste the four values below and the
 * landing page prices, the in-app upgrade panel and the license check all
 * follow - no other file needs to change.
 *
 *   organizationId      Polar organization ID (starts with "org_")
 *   customerPortalUrl   The customer portal link shown in "Manage subscription"
 *   plans.*.checkout.monthly / .annual
 *                       Checkout links for each plan and billing period
 *   plans.*.benefitId   License-key benefit ID for the plan, so a validated key
 *                       can be mapped back to a plan (Starter / Freelancer / Studio)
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
    organizationId: "",
    customerPortalUrl: "",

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
        benefitId: "",
        checkout: { monthly: "", annual: "" }
      },
      studio: {
        name: "Studio",
        clients: 30,
        benefitId: "",
        checkout: { monthly: "", annual: "" }
      }
    }
  },

  /* Prices are display-only; Polar is the source of truth at checkout. */
  pricing: {
    starter: { monthly: 19, annual: 190, annualPerMonth: 16 },
    freelancer: { monthly: 29, annual: 290, annualPerMonth: 24 },
    studio: { monthly: 49, annual: 490, annualPerMonth: 41 }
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
