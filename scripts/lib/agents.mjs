import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.PIPELINE_MODEL || "claude-opus-4-8";

let _client;
export function client() {
  if (!_client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set. Copy .env.example to .env.local and add your key, then re-run."
      );
    }
    _client = new Anthropic();
  }
  return _client;
}

const ARTICLE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Article title. Natural, not keyword-stuffed. Max ~65 chars." },
    description: { type: "string", description: "Meta description, 140-160 chars, answers the query directly." },
    category: {
      type: "string",
      enum: ["prevention", "identification", "treatment", "commercial", "seasonal", "safety"],
    },
    tags: { type: "array", items: { type: "string" }, description: "3-6 lowercase topical tags." },
    body: {
      type: "string",
      description:
        "The article in Markdown. Starts with a direct answer paragraph (no H1 — the page renders the title). Uses ## and ### headings, short paragraphs, and lists where they genuinely help.",
    },
    faqs: {
      type: "array",
      description: "2-4 genuine follow-up questions a reader would still have.",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
        },
        required: ["question", "answer"],
        additionalProperties: false,
      },
    },
    safetyClaims: {
      type: "array",
      description:
        "Every claim in this article that touches pesticide use, chemical exposure, health risk, or safety around children/pets/food. Empty array only if the article genuinely makes none. Be exhaustive and honest — this list is what the human reviewer checks.",
      items: { type: "string" },
    },
  },
  required: ["title", "description", "category", "tags", "body", "faqs", "safetyClaims"],
  additionalProperties: false,
};

const QC_SCHEMA = {
  type: "object",
  properties: {
    intentMatch: { type: "boolean", description: "Does the article actually answer the search query?" },
    qualityScore: { type: "integer", description: "1-10. Would this genuinely help a reader? Be harsh." },
    isThin: { type: "boolean", description: "True if this is padded, generic, or says nothing a reader couldn't guess." },
    factualConcerns: {
      type: "array",
      description: "Specific claims that are wrong, unverifiable, or overstated. Quote them.",
      items: { type: "string" },
    },
    safetyFlags: {
      type: "array",
      description:
        "Claims about pesticides, chemical exposure, or health risk that a licensed professional must sign off on before publication. Err heavily toward flagging.",
      items: { type: "string" },
    },
    verdict: { type: "string", enum: ["queue", "reject"] },
    reasoning: { type: "string", description: "One paragraph explaining the verdict." },
  },
  required: ["intentMatch", "qualityScore", "isThin", "factualConcerns", "safetyFlags", "verdict", "reasoning"],
  additionalProperties: false,
};

/**
 * The site's own data as grounding + brand voice. Marked for prompt caching:
 * it's identical across every article in a run, and on Opus 4.8 the cacheable
 * prefix minimum is 4096 tokens — this block clears it, so a 5-article run
 * pays the full context price once instead of five times.
 */
function groundingBlocks(context, styleSamples) {
  const samples = styleSamples.length
    ? styleSamples.map((s) => `### ${s.title}\n${s.excerpt}`).join("\n\n")
    : "(No published articles yet — take the house voice from the pest library below.)";

  return [
    {
      type: "text",
      text: `You write for Urban Pest Solution, an integrated pest management (IPM) company in Lahore, Pakistan, serving commercial and residential clients across Pakistan.

Their own pest library (this is the house voice, and the source of truth for pest facts):
${context.pestLibrary}

Their services (only ever reference services that actually appear here):
${context.services}

Recent published articles, for voice:
${samples}`,
      cache_control: { type: "ephemeral" },
    },
  ];
}

const WRITER_SYSTEM = `You are a writer for Urban Pest Solution's blog. You write for people with an actual pest problem right now, in Pakistan.

Hard rules:

1. ANSWER THE QUERY IN THE FIRST PARAGRAPH. No throat-clearing, no "pests are a common problem in many households". The reader has a question; answer it, then elaborate.

2. NEVER INVENT FACTS. No made-up statistics, no fabricated study citations, no invented product names, no specific pesticide concentrations or dosages. If a specific number would be needed and you don't know it, write around it. An honest general statement beats a confident fabrication.

3. NEVER INVENT SERVICES. Only reference services that appear in the provided company data.

4. SAFETY IS NOT A PLACE TO IMPROVISE. Do not give dosage instructions, mixing ratios, or DIY chemical protocols. For anything involving pesticide application, the correct answer is what a licensed professional does and why — not a recipe. Where a real health risk exists (children, pets, food areas, pregnancy, asthma), say so plainly.

5. Write for Pakistan. Monsoon, not "fall". Lahore/Karachi climate. Local building construction. Do not write American suburban assumptions.

6. Earn the length. A 700-word article that answers the question fully beats a padded 1500-word one. Aim for 800-1400 words of substance.

7. Plain markdown body: no H1 (the page renders the title), use ## and ###. No emoji. No "In conclusion".

8. In safetyClaims, list EVERY claim you made touching pesticides, chemical exposure, or health. This list goes to a human expert reviewer. Under-reporting it is the worst thing you can do — you are not the last line of defence, but you are the one who knows what you wrote.`;

const QC_SYSTEM = `You are the quality gate for a pest control company's blog. A human expert reviews everything after you — your job is to catch what wastes their time, and to flag what needs their expertise.

Judge harshly. This is a real business's real domain; thin AI content damages their search rankings and their credibility.

Reject if: the article doesn't answer the query, is padded or generic, invents facts or statistics, references services the company doesn't offer, or gives DIY chemical dosage instructions.

Flag (but don't necessarily reject) every claim touching pesticide use, chemical exposure, or health risk. Err heavily toward flagging — a false flag costs the reviewer 30 seconds; a missed one costs them their professional credibility. An article can be well-written and still need expert sign-off.

"queue" means: worth a human's time to review. "reject" means: not salvageable, don't waste their attention.`;

/** Pulls the JSON out of a structured-output response. */
function parseStructured(message) {
  const text = message.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Model did not return valid JSON. Got: ${text.slice(0, 300)}`);
  }
}

export async function writeArticle({ keyword, category, context, styleSamples, evidence }) {
  const evidenceNote = evidence
    ? `\n\nSearch Console data for this query: ${evidence.impressions} impressions over the last 90 days at average position ${evidence.position.toFixed(1)}. Google already shows this site for this query — people are searching this exact thing and not finding a good answer. Write the answer they wanted.`
    : "";

  // Streamed: long-form output plus adaptive thinking can run well past the
  // non-streaming HTTP timeout.
  const stream = client().messages.stream({
    model: MODEL,
    max_tokens: 32000,
    thinking: { type: "adaptive" },
    output_config: {
      effort: "high",
      format: { type: "json_schema", schema: ARTICLE_SCHEMA },
    },
    system: [...groundingBlocks(context, styleSamples), { type: "text", text: WRITER_SYSTEM }],
    messages: [
      {
        role: "user",
        content: `Write the article that answers this search query: "${keyword}"${
          category ? `\n\nSuggested category: ${category}` : ""
        }${evidenceNote}`,
      },
    ],
  });

  return parseStructured(await stream.finalMessage());
}

export async function reviewArticle({ keyword, article, context }) {
  const message = await client().messages.create({
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: {
      effort: "high",
      format: { type: "json_schema", schema: QC_SCHEMA },
    },
    system: [...groundingBlocks(context, []), { type: "text", text: QC_SYSTEM }],
    messages: [
      {
        role: "user",
        content: `Target search query: "${keyword}"

Title: ${article.title}
Meta description: ${article.description}

The writer self-reported these safety claims:
${article.safetyClaims.length ? article.safetyClaims.map((c) => `- ${c}`).join("\n") : "(none reported)"}

Article body:
${article.body}

FAQs:
${article.faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")}

Review it. Check the writer's self-reported safety list against what the article actually says — if they missed one, that is exactly what you are here to catch.`,
      },
    ],
  });

  return parseStructured(message);
}
