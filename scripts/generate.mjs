import { config } from "dotenv";

// This repo keeps secrets in .env.local (Next.js convention), not .env.
config({ path: ".env.local" });
import fs from "node:fs";
import matter from "gray-matter";
import {
  DRAFTS_DIR,
  ensureDir,
  slugify,
  isClaimed,
  getSeedKeywords,
  getStyleSamples,
  getSiteContext,
  draftPath,
} from "./lib/pipeline.mjs";
import { isGscConfigured, fetchQueries, findStrikingDistance, isArticleShaped } from "./lib/gsc.mjs";
import { writeArticle, reviewArticle } from "./lib/agents.mjs";

/**
 * keyword -> writer -> QC -> review queue.
 *
 * This script CANNOT publish. It only ever writes to content/drafts/. Drafts
 * carry no reviewedBy/reviewedOn, and src/lib/blog.ts refuses to build a post
 * without those — so nothing here can reach the live site without a human
 * running `npm run approve`. That is the whole design.
 */

async function pickKeywords(count) {
  if (isGscConfigured()) {
    console.log("Search Console configured — pulling real query data…\n");
    try {
      const rows = await fetchQueries({ days: 90 });
      const striking = findStrikingDistance(rows)
        .filter((r) => isArticleShaped(r.query))
        .filter((r) => !isClaimed(r.query));

      if (striking.length > 0) {
        console.log(`${rows.length} queries; ${striking.length} unclaimed striking-distance opportunities.\n`);
        return striking.slice(0, count).map((r) => ({
          keyword: r.query,
          category: null,
          evidence: { impressions: r.impressions, position: r.position, ctr: r.ctr },
        }));
      }
      console.log("No new striking-distance queries. Falling back to the seed bank.\n");
    } catch (err) {
      console.error(`Search Console query failed: ${err.message}`);
      console.error("Falling back to the seed keyword bank.\n");
    }
  } else {
    console.log("Search Console not configured — using the seed keyword bank.");
    console.log("(These are curated guesses, not measured demand. See scripts/README.md.)\n");
  }

  return getSeedKeywords()
    .filter((k) => !isClaimed(k.keyword))
    .slice(0, count)
    .map((k) => ({ ...k, evidence: null }));
}

async function main() {
  const count = Number(process.argv[2]) || 3;
  ensureDir(DRAFTS_DIR);

  const targets = await pickKeywords(count);
  if (targets.length === 0) {
    console.log("No unclaimed keywords available. Every keyword is already published or queued.");
    return;
  }

  const context = getSiteContext();
  const styleSamples = getStyleSamples();
  let queued = 0;
  let rejected = 0;

  for (const [i, target] of targets.entries()) {
    console.log(`[${i + 1}/${targets.length}] "${target.keyword}"`);

    try {
      const article = await writeArticle({
        keyword: target.keyword,
        category: target.category,
        context,
        styleSamples,
        evidence: target.evidence,
      });
      console.log(`  written: "${article.title}"`);

      const qc = await reviewArticle({ keyword: target.keyword, article, context });
      console.log(`  QC: ${qc.qualityScore}/10 · ${qc.verdict}`);

      if (qc.verdict === "reject") {
        console.log(`  rejected — ${qc.reasoning}\n`);
        rejected++;
        continue;
      }

      const slug = slugify(article.title);
      const allSafety = [...new Set([...article.safetyClaims, ...qc.safetyFlags])];

      // No reviewedBy/reviewedOn — that is deliberate. `npm run approve` adds
      // them; until then this file cannot become a page.
      const file = matter.stringify(article.body, {
        title: article.title,
        description: article.description,
        category: article.category,
        date: new Date().toISOString().slice(0, 10),
        author: "Urban Pest Solution",
        tags: article.tags,
        keyword: target.keyword,
        faqs: article.faqs,
        _review: {
          qualityScore: qc.qualityScore,
          intentMatch: qc.intentMatch,
          isThin: qc.isThin,
          reasoning: qc.reasoning,
          factualConcerns: qc.factualConcerns,
          safetyClaimsToVerify: allSafety,
          gscEvidence: target.evidence,
        },
      });

      fs.writeFileSync(draftPath(slug), file);
      queued++;
      console.log(`  queued: content/drafts/${slug}.md`);
      if (allSafety.length > 0) {
        console.log(`  ⚠ ${allSafety.length} safety claim(s) need your sign-off\n`);
      } else {
        console.log("");
      }
    } catch (err) {
      console.error(`  failed: ${err.message}\n`);
    }
  }

  console.log(`Done. ${queued} queued for review, ${rejected} rejected by QC.`);
  if (queued > 0) console.log("Next: npm run drafts");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
