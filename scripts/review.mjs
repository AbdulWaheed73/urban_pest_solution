import { config } from "dotenv";

// This repo keeps secrets in .env.local (Next.js convention), not .env.
config({ path: ".env.local" });
import fs from "node:fs";
import matter from "gray-matter";
import {
  BLOG_DIR,
  DRAFTS_DIR,
  ensureDir,
  getDraftPosts,
  draftPath,
  publishedPath,
} from "./lib/pipeline.mjs";

/**
 * The human gate.
 *
 *   node scripts/review.mjs list
 *   node scripts/review.mjs show <slug>
 *   node scripts/review.mjs approve <slug> --by "Your Name"
 *   node scripts/review.mjs reject <slug>
 *
 * approve is the ONLY thing that stamps reviewedBy/reviewedOn, and the blog's
 * content layer refuses to build a post without them. So publication requires a
 * named human every time — there is no --yes, no --all, and no auto-approve.
 */

function list() {
  const drafts = getDraftPosts();
  if (drafts.length === 0) {
    console.log("Review queue is empty. Run `npm run generate` to write some drafts.");
    return;
  }

  console.log(`${drafts.length} draft(s) awaiting review:\n`);
  for (const d of drafts) {
    const r = d._review ?? {};
    console.log(`  ${d.slug}`);
    console.log(`    ${d.title}`);
    console.log(`    target: "${d.keyword}"`);
    console.log(`    QC: ${r.qualityScore ?? "?"}/10${r.isThin ? " · FLAGGED THIN" : ""}`);
    if (r.gscEvidence) {
      console.log(
        `    GSC: ${r.gscEvidence.impressions} impressions, avg position ${r.gscEvidence.position.toFixed(1)}`
      );
    }
    if (r.factualConcerns?.length) {
      console.log(`    ⚠ ${r.factualConcerns.length} factual concern(s)`);
    }
    if (r.safetyClaimsToVerify?.length) {
      console.log(`    ⚠ ${r.safetyClaimsToVerify.length} safety claim(s) needing sign-off`);
    }
    console.log("");
  }
  console.log("Read one:    npm run review:show <slug>");
  console.log('Approve:     npm run approve <slug> -- --by "Your Name"');
}

function show(slug) {
  const file = draftPath(slug);
  if (!fs.existsSync(file)) {
    console.error(`No draft named "${slug}". Run \`npm run drafts\` to see the queue.`);
    process.exit(1);
  }

  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const r = data._review ?? {};

  console.log(`\n${"=".repeat(70)}`);
  console.log(data.title);
  console.log("=".repeat(70));
  console.log(`Target query : ${data.keyword}`);
  console.log(`Category     : ${data.category}`);
  console.log(`Description  : ${data.description}`);
  console.log(`QC score     : ${r.qualityScore ?? "?"}/10`);
  console.log(`QC reasoning : ${r.reasoning ?? "—"}`);

  if (r.factualConcerns?.length) {
    console.log(`\n--- FACTUAL CONCERNS ---`);
    r.factualConcerns.forEach((c) => console.log(`  • ${c}`));
  }

  if (r.safetyClaimsToVerify?.length) {
    console.log(`\n--- SAFETY CLAIMS — VERIFY EACH BEFORE APPROVING ---`);
    r.safetyClaimsToVerify.forEach((c) => console.log(`  • ${c}`));
    console.log("\n  These are pesticide/health claims. No QC agent can confirm these");
    console.log("  are correct — that needs your field knowledge. Check them yourself.");
  }

  console.log(`\n${"-".repeat(70)}\n`);
  console.log(content);
  if (data.faqs?.length) {
    console.log(`\n--- FAQs ---`);
    data.faqs.forEach((f) => console.log(`\nQ: ${f.question}\nA: ${f.answer}`));
  }
  console.log(`\n${"-".repeat(70)}`);
  console.log(`\nApprove: npm run approve ${slug} -- --by "Your Name"`);
  console.log(`Reject:  npm run reject ${slug}`);
}

function approve(slug, reviewer) {
  const file = draftPath(slug);
  if (!fs.existsSync(file)) {
    console.error(`No draft named "${slug}".`);
    process.exit(1);
  }

  if (!reviewer) {
    console.error('A reviewer name is required: npm run approve ' + slug + ' -- --by "Your Name"');
    console.error("");
    console.error("This is not paperwork. The name is published on the article as the");
    console.error("person who verified it, and it is what Google reads as expert review");
    console.error("on health-adjacent content. Only put your name on it if you actually");
    console.error("checked the treatment advice and safety claims.");
    process.exit(1);
  }

  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const safety = data._review?.safetyClaimsToVerify ?? [];

  if (safety.length > 0) {
    console.log(`\n⚠  This article makes ${safety.length} safety/pesticide claim(s):\n`);
    safety.forEach((c) => console.log(`   • ${c}`));
    console.log(`\n   By approving, ${reviewer} is attesting these are correct.\n`);
  }

  // Strip the internal QC block; stamp the sign-off. These two fields are what
  // the content layer requires, so this line is the publication boundary.
  const { _review, ...frontmatter } = data;
  const published = matter.stringify(content, {
    ...frontmatter,
    reviewedBy: reviewer,
    reviewedOn: new Date().toISOString().slice(0, 10),
  });

  ensureDir(BLOG_DIR);
  fs.writeFileSync(publishedPath(slug), published);
  fs.unlinkSync(file);

  console.log(`Published: content/blog/${slug}.md`);
  console.log(`Reviewed by ${reviewer}. It goes live on your next deploy.`);
}

function reject(slug) {
  const file = draftPath(slug);
  if (!fs.existsSync(file)) {
    console.error(`No draft named "${slug}".`);
    process.exit(1);
  }
  fs.unlinkSync(file);
  console.log(`Discarded draft: ${slug}`);
}

const [command, slug, ...rest] = process.argv.slice(2);
const byIndex = rest.indexOf("--by");
const reviewer = byIndex !== -1 ? rest[byIndex + 1] : process.env.REVIEWER_NAME;

switch (command) {
  case "list":
    list();
    break;
  case "show":
    show(slug);
    break;
  case "approve":
    approve(slug, reviewer);
    break;
  case "reject":
    reject(slug);
    break;
  default:
    console.log("Usage:");
    console.log("  npm run drafts                                 list the review queue");
    console.log("  npm run review:show <slug>                     read a draft in full");
    console.log('  npm run approve <slug> -- --by "Your Name"     verify and publish');
    console.log("  npm run reject <slug>                          discard");
}
