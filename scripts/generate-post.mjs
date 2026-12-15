// Daily writer: reads CRE news feeds, picks a story, and writes an original,
// locally focused post for today's market. Run: node scripts/generate-post.mjs
//
// Env:
//   AI_PROVIDER   anthropic (default) | openai | mock
//   ANTHROPIC_API_KEY / OPENAI_API_KEY
//   AI_MODEL      optional model override
//   FORCE_CITY    optional city slug (e.g. mesa) to override the rotation
//   DRY_RUN=1     print the post instead of saving it
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { XMLParser } from "fast-xml-parser";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const cfg = read("site.config.json");
const cities = read("data/cities.json");
const { feeds } = read("data/feeds.json");
const usedPath = path.join(ROOT, "data/used-sources.json");
const used = new Set(read("data/used-sources.json"));
const POSTS = path.join(ROOT, "content/posts");
const provider = (process.env.AI_PROVIDER || "anthropic").toLowerCase();

// ---------- 1. Today's market and property type ----------
const now = new Date();
const today = new Date(now.toLocaleString("en-US", { timeZone: "America/Phoenix" }));
const dayNum = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
const city = process.env.FORCE_CITY ? cities.find(c => c.slug === process.env.FORCE_CITY) : cities[dayNum % cities.length];
if (!city) throw new Error(`Unknown FORCE_CITY "${process.env.FORCE_CITY}"`);
const propertyType = city.propertyFocus[Math.floor(dayNum / cities.length) % city.propertyFocus.length];
const dateStr = today.toISOString().slice(0, 10);

if (fs.readdirSync(POSTS).some(f => f.startsWith(dateStr)) && !process.env.ALLOW_SECOND_POST) {
  console.log(`A post for ${dateStr} already exists. Skipping.`);
  process.exit(0);
}
console.log(`Today: ${city.name} / ${propertyType}`);

// ---------- 2. Gather candidate stories ----------
const parser = new XMLParser({ ignoreAttributes: false });
const strip = s => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
async function readFeed(f) {
  try {
    const res = await fetch(f.url, { headers: { "User-Agent": "SolutionsCommercialBot/1.0 (+" + cfg.siteUrl + ")" }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(res.status);
    const x = parser.parse(await res.text());
    const items = x?.rss?.channel?.item || x?.feed?.entry || [];
    return (Array.isArray(items) ? items : [items]).map(i => ({
      title: strip(i.title?.["#text"] ?? i.title),
      url: typeof i.link === "string" ? i.link : i.link?.["@_href"] || i.guid?.["#text"] || i.guid,
      summary: strip(i.description || i.summary || i["content:encoded"] || "").slice(0, 700),
      publisher: strip(i.source?.["#text"]) || f.name.replace(/^Google News: .*/, "news report"),
      date: new Date(i.pubDate || i.published || i.updated || Date.now())
    })).filter(i => i.title && i.url);
  } catch (e) { console.warn(`Feed failed: ${f.name} (${e.message})`); return []; }
}

const localTerms = ["arizona", "phoenix", " az", "valley", ...cities.map(c => c.name.toLowerCase()), ...city.corridors.map(c => c.toLowerCase().split(" ")[0])];
const typeTerms = { industrial: ["industrial", "warehouse", "logistics", "manufactur", "distribution"], office: ["office", "workplace", "headquarters"], retail: ["retail", "restaurant", "shopping", "grocery"], multifamily: ["multifamily", "apartment"], land: ["land", "acre", "development", "entitle"], "medical office": ["medical", "healthcare", "clinic", "hospital"], flex: ["flex", "industrial", "r&d"] };
function score(item) {
  const t = (item.title + " " + item.summary).toLowerCase();
  let s = 0;
  if (t.includes(city.name.toLowerCase())) s += 12;
  s += localTerms.filter(k => t.includes(k)).length * 3;
  s += (typeTerms[propertyType] || []).filter(k => t.includes(k)).length * 4;
  if (/commercial real estate|cre\b|lease|cap rate|vacancy|investment sale|acquir/.test(t)) s += 3;
  const ageDays = (Date.now() - item.date) / 86400000;
  s -= Math.min(ageDays, 30) * 0.5;
  if (ageDays > 21) s -= 20;
  return s;
}

let candidates = [];
if (provider !== "mock") candidates = (await Promise.all(feeds.map(readFeed))).flat();
candidates = candidates.filter(c => !used.has(c.url) && !used.has(c.title)).map(c => ({ ...c, score: score(c) })).sort((a, b) => b.score - a.score);
const story = candidates[0] && candidates[0].score > 0 ? candidates[0] : null;
console.log(story ? `Story: ${story.title} (${story.score.toFixed(1)})` : "No fitting story today. Writing an evergreen local guide.");

// ---------- 3. Write ----------
const recent = fs.readdirSync(POSTS).filter(f => f.endsWith(".json")).sort().slice(-40).map(f => JSON.parse(fs.readFileSync(path.join(POSTS, f), "utf8")).title);

const system = `You write market commentary for ${cfg.siteName} at ${cfg.brokerage}, a commercial real estate team in metro Phoenix, led by ${cfg.agent.name}, ${cfg.agent.title}. Your readers are business owners, tenants, landlords and investors.

Rules you must follow:
- Write ORIGINAL analysis. Do not copy, closely paraphrase or restructure the source article. Use it only as a starting point; at most one short quotation under 15 words, attributed.
- Never invent statistics, rents, vacancy rates, cap rates, transaction details, company plans or quotes. Only state numbers that appear in the source summary or in the recorded-sales figures provided, and attribute them. Otherwise speak qualitatively.
- Only describe local places using the city facts provided or widely known geography. If unsure, leave it out.
- Make the article genuinely useful for a ${city.name} reader: what the news means locally, what to watch, and practical steps.
- Optimise for local SEO and answer engines: put the city name and property type in the title and first paragraph, use question-style H2 headings where natural, write a direct 2-3 sentence quick answer, and write FAQs that a person might ask a voice assistant or AI search tool.
- Mention "${cfg.siteName} at ${cfg.brokerage}" once, near the end, in a short "How we help" section. No hype, no superlatives, no guarantees.
- Plain American English, active voice, short paragraphs. 850-1200 words in bodyMarkdown. Use Markdown H2/H3 headings and lists; do not include an H1.
- This is general information, not legal, tax or investment advice.
- When you mention cap rate, net operating income (NOI) or cash-on-cash return, link the first mention to our guide using these exact Markdown links: [cap rate](/education/cap-rate/), [net operating income](/education/net-operating-income/), [cash-on-cash return](/education/cash-on-cash-return/). Do the same for [debt service coverage ratio](/education/debt-service-coverage-ratio/), [NNN lease](/education/nnn-lease/) and [1031 exchange](/education/1031-exchange/).
- When the post discusses what a property is worth, pricing a sale or whether to sell, link one natural mention to our valuations page with this exact Markdown link: [broker price opinion](/valuations/). Never call a broker price opinion an appraisal.
- Avoid repeating these recent titles: ${recent.slice(-15).join(" | ") || "none"}.

Return ONLY a JSON object with these keys:
title (45-60 chars, includes "${city.name}" and "AZ"),
slug (lowercase-hyphenated, max 70 chars),
metaDescription (120-155 chars),
quickAnswer (2-3 sentences that directly answer the main question),
keyTakeaways (array of 3-5 sentences),
bodyMarkdown (string),
faqs (array of 3-5 {"q","a"}; answers 1-3 sentences; the last one asks who can help in ${city.name} and answers with ${cfg.siteName} at ${cfg.brokerage}, ${cfg.agent.name}, ${cfg.agent.phone}),
keywords (array of 5-8 local search phrases).`;

// Real recorded-sales figures from our weekly public-records feed (data/sales/summary.json), when available.
const salesFacts = (() => {
  try {
    const sum = JSON.parse(fs.readFileSync(path.join(ROOT, "data/sales/summary.json"), "utf8"));
    const s = sum.cities?.[city.slug];
    if (!s || !s.sales) return "";
    const t = s.types?.[{ "medical office": "medical", flex: "industrial" }[propertyType] || propertyType];
    const m = n => "$" + Math.round(n).toLocaleString("en-US");
    return `\nRecorded commercial sales in ${city.name}, 12 months to ${sum.updated}: ${s.sales} sales totaling ${m(s.volume)}.` +
      (t ? ` ${propertyType}: ${t.sales} sales, median price ${m(t.medianPrice)}; largest ${t.largest.street || t.largest.label} at ${m(t.largest.price)}, recorded ${t.largest.date}.` : "") +
      ` Source: Maricopa County public records compiled by ${cfg.siteName}. If you use these figures, link our report once: [${city.name} commercial sales report](/sales/${city.slug}/).`;
  } catch { return ""; }
})();

const cityFacts = `City: ${city.name}, Arizona (${city.county})
Summary: ${city.summary}
Corridors and areas: ${city.corridors.join("; ")}
Property types we focus on here: ${city.propertyFocus.join(", ")}
Target search phrases: ${city.keywords.join("; ")}
Today's property-type focus: ${propertyType}${salesFacts}`;

const userMsg = story
  ? `${cityFacts}\n\nSource story (headline and summary only):\nHeadline: ${story.title}\nPublisher: ${story.publisher}\nSummary: ${story.summary || "(no summary provided)"}\nURL: ${story.url}\n\nWrite a post explaining what this news means for ${propertyType} real estate in ${city.name}. If the story is national, connect it carefully to ${city.name} without inventing local facts.`
  : `${cityFacts}\n\nThere is no news story today. Write an evergreen, practical guide about ${propertyType} real estate in ${city.name} for tenants, owners or investors. Pick a specific angle not covered by the recent titles.`;

async function callAI() {
  if (provider === "mock") {
    return { title: `${titleCase(propertyType)} Space in ${city.name}, AZ: A Test Post`, slug: `test-${city.slug}-${propertyType.replace(/\s+/g, "-")}`, metaDescription: `Test post generated by the mock writer for ${city.name}, AZ ${propertyType} real estate. Replace the AI provider to publish real posts daily.`.slice(0, 158), quickAnswer: `This is a mock post for ${city.name}. It proves the pipeline works end to end.`, keyTakeaways: ["The feed reader ran.", "The post was validated.", "The site rebuilt."], bodyMarkdown: `## What is this?\n\n${"This is placeholder text from the mock writer. ".repeat(140)}\n\n## How we help\n\n${cfg.siteName}, brokered by ${cfg.brokerage}.`, faqs: [{ q: `Who can help in ${city.name}?`, a: `${cfg.siteName}, brokered by ${cfg.brokerage}. Call ${cfg.agent.name} at ${cfg.agent.phone}.` }], keywords: city.keywords };
  }
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || "gpt-4.1", response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: userMsg }] }) });
    if (!r.ok) throw new Error(`OpenAI ${r.status}: ${await r.text()}`);
    return JSON.parse((await r.json()).choices[0].message.content);
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.AI_MODEL || "claude-sonnet-5-5", max_tokens: 6000, system, messages: [{ role: "user", content: userMsg }] }) });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${await r.text()}`);
  const text = (await r.json()).content.map(b => b.text || "").join("");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}
function titleCase(s) { return s.replace(/\b\w/g, c => c.toUpperCase()); }

// ---------- 4. Validate ----------
function validate(p) {
  const errs = [];
  for (const k of ["title", "slug", "metaDescription", "quickAnswer", "bodyMarkdown"]) if (!p[k] || typeof p[k] !== "string") errs.push(`missing ${k}`);
  if (!Array.isArray(p.faqs) || !p.faqs.length) errs.push("missing faqs");
  if (!Array.isArray(p.keyTakeaways)) errs.push("missing keyTakeaways");
  const words = (p.bodyMarkdown || "").split(/\s+/).length;
  if (provider !== "mock" && words < 600) errs.push(`too short (${words} words)`);
  if (/^#\s/m.test(p.bodyMarkdown || "")) p.bodyMarkdown = p.bodyMarkdown.replace(/^#\s.*$/m, "").trim();
  if (story?.summary) {
    // Guard against copying: reject if any 12-word run from the source summary appears in the post.
    const src = story.summary.toLowerCase().split(/\s+/);
    const body = p.bodyMarkdown.toLowerCase();
    for (let i = 0; i + 12 <= src.length; i++) if (body.includes(src.slice(i, i + 12).join(" "))) { errs.push("copies source wording"); break; }
  }
  return errs;
}

let post, errs = [];
for (let attempt = 1; attempt <= 3; attempt++) {
  try { post = await callAI(); errs = validate(post); } catch (e) { errs = [e.message]; }
  if (!errs.length) break;
  console.warn(`Attempt ${attempt} rejected: ${errs.join("; ")}`);
}
if (errs.length) { console.error("Could not produce a valid post today."); process.exit(1); }

post.slug = String(post.slug).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
if (fs.readdirSync(POSTS).some(f => f.endsWith(`-${post.slug}.json`))) post.slug += `-${dateStr.replace(/-/g, "")}`;
Object.assign(post, {
  date: new Date().toISOString(), city: city.slug, propertyType, author: cfg.agent.name, generatedBy: provider,
  source: story ? { title: story.title, url: story.url, publisher: story.publisher } : null
});

if (process.env.DRY_RUN) { console.log(JSON.stringify(post, null, 2)); process.exit(0); }
fs.writeFileSync(path.join(POSTS, `${dateStr}-${post.slug}.json`), JSON.stringify(post, null, 2));
if (story) { used.add(story.url); fs.writeFileSync(usedPath, JSON.stringify([...used].slice(-2000), null, 2)); }
console.log(`Saved: content/posts/${dateStr}-${post.slug}.json`);
