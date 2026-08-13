import fs from "node:fs";
import { google } from "googleapis";

/**
 * Google Search Console keyword source.
 *
 * What this gives you and what it does NOT:
 *
 *   GSC reports queries your site ALREADY gets impressions for. It is real
 *   measured data from Google — not an estimate, and not a guess. That makes
 *   it strictly better than asking an LLM, which cannot know search volumes
 *   and will invent them if asked.
 *
 *   The tradeoff: GSC is blind to anything you don't already surface for. It
 *   cannot find greenfield keywords. For that you need a paid corpus
 *   (DataForSEO/Ahrefs). See findStrikingDistance() below for why the GSC
 *   subset is still the highest-ROI place to start.
 */

const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly"];

function loadCredentials() {
  const inline = process.env.GSC_SERVICE_ACCOUNT_JSON;
  if (inline) {
    try {
      return JSON.parse(inline);
    } catch {
      throw new Error("GSC_SERVICE_ACCOUNT_JSON is set but is not valid JSON.");
    }
  }

  const keyFile = process.env.GSC_SERVICE_ACCOUNT_FILE;
  if (keyFile) {
    if (!fs.existsSync(keyFile)) {
      throw new Error(`GSC_SERVICE_ACCOUNT_FILE points to a missing file: ${keyFile}`);
    }
    return JSON.parse(fs.readFileSync(keyFile, "utf8"));
  }

  return null;
}

export function isGscConfigured() {
  return Boolean(
    (process.env.GSC_SERVICE_ACCOUNT_JSON || process.env.GSC_SERVICE_ACCOUNT_FILE) &&
      process.env.GSC_SITE_URL
  );
}

function client() {
  const credentials = loadCredentials();
  if (!credentials) {
    throw new Error(
      "No Search Console credentials. Set GSC_SERVICE_ACCOUNT_FILE (path to the " +
        "service-account JSON) or GSC_SERVICE_ACCOUNT_JSON (the JSON inline). " +
        "See scripts/README.md for the full setup."
    );
  }
  const auth = new google.auth.GoogleAuth({ credentials, scopes: SCOPES });
  return google.searchconsole({ version: "v1", auth });
}

function isoDaysAgo(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Raw query rows for the last `days`. `siteUrl` must exactly match the property
 * as registered in GSC — either "sc-domain:example.com" (Domain property) or
 * "https://example.com/" (URL-prefix property, trailing slash required).
 */
export async function fetchQueries({ days = 90, rowLimit = 1000 } = {}) {
  const siteUrl = process.env.GSC_SITE_URL;
  if (!siteUrl) {
    throw new Error(
      'GSC_SITE_URL is not set. Use "sc-domain:urbanpestsolution.com" for a ' +
        'Domain property or "https://urbanpestsolution.com/" for a URL-prefix property.'
    );
  }

  const searchconsole = client();
  const rows = [];
  const PAGE = 25000; // API hard cap per request
  let startRow = 0;

  // Paginate: a site with real traffic will exceed a single page.
  for (;;) {
    const res = await searchconsole.searchanalytics.query({
      siteUrl,
      requestBody: {
        startDate: isoDaysAgo(days),
        endDate: isoDaysAgo(1), // yesterday; today's data is incomplete
        dimensions: ["query"],
        rowLimit: Math.min(rowLimit, PAGE),
        startRow,
        dataState: "final",
      },
    });

    const batch = res.data.rows ?? [];
    rows.push(...batch);
    startRow += batch.length;
    if (batch.length < Math.min(rowLimit, PAGE) || rows.length >= rowLimit) break;
  }

  return rows.map((r) => ({
    query: r.keys[0],
    clicks: r.clicks ?? 0,
    impressions: r.impressions ?? 0,
    ctr: r.ctr ?? 0,
    position: r.position ?? 0,
  }));
}

/**
 * "Striking distance": queries ranking roughly page-2 (position 8-30) with
 * meaningful impressions.
 *
 * Why this is the right target rather than "high volume" keywords: Google is
 * already showing you for these terms, so it has judged the site topically
 * relevant to them — you're just not high enough to earn the click. Moving
 * position 14 to position 6 is a far cheaper win than ranking a term you have
 * no foothold on at all, and the impression count is measured, not modelled.
 */
export function findStrikingDistance(rows, { minImpressions = 20, min = 8, max = 30 } = {}) {
  return rows
    .filter((r) => r.position >= min && r.position <= max && r.impressions >= minImpressions)
    .map((r) => ({
      ...r,
      // Rough upside: what you'd gain at ~30% CTR (a realistic top-3 rate).
      opportunity: Math.round(r.impressions * (0.3 - r.ctr)),
    }))
    .filter((r) => r.opportunity > 0)
    .sort((a, b) => b.opportunity - a.opportunity);
}

/**
 * Queries with impressions but effectively no clicks — Google shows you, users
 * don't pick you. Usually means no page actually answers the query directly.
 */
export function findContentGaps(rows, { minImpressions = 50, maxCtr = 0.01 } = {}) {
  return rows
    .filter((r) => r.impressions >= minImpressions && r.ctr <= maxCtr)
    .sort((a, b) => b.impressions - a.impressions);
}

/** Question-shaped queries — these map most cleanly onto an article. */
export function isArticleShaped(query) {
  return /^(how|why|what|when|where|which|can|do|does|is|are|should)\b/i.test(query) ||
    /\b(vs|versus|best|guide|tips|prevent|get rid of|signs of|causes)\b/i.test(query);
}
