# Blog content pipeline

`keyword → writer (Claude) → QC (Claude) → review queue → you approve → published`

**Nothing publishes itself.** The generator only writes to `content/drafts/`. Drafts have no
`reviewedBy`/`reviewedOn`, and `src/lib/blog.ts` throws at build time on any post missing them —
so an unreviewed draft cannot become a page even if it's copied into `content/blog/` by accident.
`npm run approve` is the only thing that stamps the sign-off, and it requires a name.

## Setup

```bash
cp .env.example .env.local     # then add ANTHROPIC_API_KEY
```

That alone gets you running against the seed keyword bank. For real keyword data, wire up
Search Console (below).

## Daily use

```bash
npm run generate 5                          # write 5 drafts (QC drops the bad ones)
npm run drafts                              # list the queue with QC scores + safety flags
npm run review:show <slug>                  # read one in full
npm run approve <slug> -- --by "Your Name"  # verify, sign off, publish
npm run reject <slug>                       # discard
```

Then `npm run build` and deploy. Published posts are plain markdown in `content/blog/` — edit
them by hand any time.

## What the human review is actually for

The QC agent catches thin content, padding, invented facts, and services the company doesn't
offer. It **cannot** verify that treatment advice is correct — that needs field knowledge.

Every draft carries a `safetyClaimsToVerify` list: every claim touching pesticides, chemical
exposure, or health risk. Both agents contribute to it (the writer self-reports; the QC agent
catches what the writer missed). Those are the lines to actually check before your name goes on
the article. Everything else is a skim.

This matters more here than on a generic blog: pest control is health-adjacent, so Google
applies stricter E-E-A-T scrutiny, and the reviewer name is emitted in the article's JSON-LD as
a `reviewedBy` credit. That signal only works if it's true.

## Keyword sources

**Google Search Console (recommended, free).** Real measured data — queries the site already
gets impressions for. The pipeline targets *striking distance*: position 8–30 with real
impressions. Google already considers the site relevant for those terms; you're just not high
enough to earn the click. Moving position 14 → 6 is far cheaper than ranking a term you have no
foothold on.

Setup:

1. Google Cloud Console → create a project → enable the **Google Search Console API**.
2. Create a **service account**, then create a JSON key for it and download the file.
3. Search Console → your property → Settings → Users and permissions → **Add user** → paste the
   service account's email (`...@....iam.gserviceaccount.com`) → **Full** or **Restricted**.
4. Set `GSC_SITE_URL` and `GSC_SERVICE_ACCOUNT_FILE` in `.env.local`.

`GSC_SITE_URL` must match the property exactly: `sc-domain:urbanpestsolution.com` for a Domain
property, or `https://urbanpestsolution.com/` (with the trailing slash) for a URL-prefix
property. A mismatch returns 403.

**Seed bank (fallback).** `content/keywords.json` — used when GSC isn't configured or returns
nothing new. Be honest about what these are: plausible guesses at what people search. Nobody,
including an LLM, knows their real search volume.

**What's missing, honestly.** GSC is blind to anything the site doesn't already surface for, so
it can't find greenfield keywords. That needs a paid corpus (DataForSEO ~$20–50/mo, Ahrefs, or
Semrush). The pipeline shape wouldn't change — only `pickKeywords()` in `generate.mjs` and a new
adapter alongside `lib/gsc.mjs`.

## Files

| File | Role |
| --- | --- |
| `lib/gsc.mjs` | Search Console client; striking-distance and content-gap analysis |
| `lib/agents.mjs` | Writer + QC agents (Anthropic SDK, structured outputs, prompt caching) |
| `lib/pipeline.mjs` | Dedup, slugs, brand-voice + site-data grounding |
| `generate.mjs` | Orchestrates keyword → write → QC → queue |
| `review.mjs` | The human gate: list / show / approve / reject |

## Cost

Roughly $0.30–$1.00 per article (writer + QC, at `effort: high` with adaptive thinking on
Opus 4.8). The site's pest library is sent as grounding context on every call but is marked for
prompt caching, so a multi-article run pays for it once rather than per article.
