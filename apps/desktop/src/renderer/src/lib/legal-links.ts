import { WEBSITE_URL } from "../components/launcher/system/icons";

export const LEGAL_PAGES = ["terms", "privacy", "refunds"];

export const LEGAL_URLS = {
  terms: `${WEBSITE_URL}/terms/`,
  privacy: `${WEBSITE_URL}/privacy/`,
  refunds: `${WEBSITE_URL}/refunds/`,
};

export const LEGAL_COPY = {
  terms: { title: "Terms of Service", blurb: "What you agree to when you use HypeMyStream." },
  privacy: { title: "Privacy Policy", blurb: "What we collect and how we use it." },
  refunds: { title: "Refunds and cancellation", blurb: "How to cancel Pro and your 14-day right to a refund." },
};

export function legalAddress(page) {
  return LEGAL_URLS[page].replace(/^https?:\/\//, "");
}
