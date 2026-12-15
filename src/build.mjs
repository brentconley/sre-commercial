// Static site builder for Solutions Commercial Team at eXp Realty. Run: node src/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { buildEducation, guides } from "./education.mjs";
import { buildValuations } from "./valuations.mjs";
import { buildSales } from "./sales.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cities.json"), "utf8"));
const cityBySlug = Object.fromEntries(cities.map(c => [c.slug, c]));
const SITE = cfg.siteUrl.replace(/\/$/, "");
const BRAND = `${cfg.siteName} at ${cfg.brokerage}`; // e.g. "Solutions Commercial Team at eXp Realty"
const BASE = (process.env.PREVIEW ? "" : process.env.BASE_PATH ?? new URL(cfg.siteUrl).pathname).replace(/\/$/, ""); // sub-path when hosted at user.github.io/repo

// ---------- helpers ----------
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const u = p => BASE + p;
const abs = p => SITE + p; // SITE already includes any sub-path
const fmtDate = d => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Phoenix" });
const PREVIEW = !!process.env.PREVIEW; // relative links, for viewing without a web server
const relativize = (rel, html) => {
  if (!PREVIEW || !rel.endsWith(".html")) return html;
  const up = "../".repeat(rel.split("/").length - 1) || "./";
  return html.replace(/(href|src)="\/(?!\/)([^"#]*)(#[^"]*)?"/g, (m, a, p, h = "") =>
    `${a}="${up}${p === "" || p.endsWith("/") ? p + "index.html" : p}${h}"`);
};
const SITE_HOST = new URL(cfg.siteUrl).host.replace(/^www\./, "");
// Links that leave the site pass no ranking credit: every outside link gets rel="nofollow noopener".
const nofollow = html => html.replace(/<a\b([^>]*?)\shref="(https?:\/\/[^"]+)"([^>]*)>/g, (m, pre, href, post) => {
  let host = ""; try { host = new URL(href).host.replace(/^www\./, ""); } catch {}
  if (host === SITE_HOST) return m;
  if (/\srel="/.test(pre + post)) return m.replace(/\srel="([^"]*)"/, (r, v) => ` rel="${[...new Set(`${v} nofollow noopener`.split(/\s+/).filter(Boolean))].join(" ")}"`);
  return `<a${pre} href="${href}"${post} rel="nofollow noopener">`;
});
const write = (rel, html) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, relativize(rel, rel.endsWith(".html") ? nofollow(html) : html)); };
const telHref = "tel:+1" + cfg.agent.phone.replace(/\D/g, "");
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
const titleCase = s => s.replace(/\b\w/g, c => c.toUpperCase());

const posts = fs.existsSync(path.join(ROOT, "content/posts"))
  ? fs.readdirSync(path.join(ROOT, "content/posts")).filter(f => f.endsWith(".json"))
      .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, "content/posts", f), "utf8")))
      .filter(p => !p.draft && new Date(p.date) <= new Date())
      .sort((a, b) => new Date(b.date) - new Date(a.date))
  : [];

const org = {
  "@type": ["RealEstateAgent", "LocalBusiness"],
  "@id": SITE + "/#org",
  name: BRAND,
  alternateName: cfg.siteName,
  url: SITE + "/",
  telephone: "+1-" + cfg.agent.phone,
  ...(cfg.agent.email ? { email: cfg.agent.email } : {}),
  address: { "@type": "PostalAddress", streetAddress: cfg.office.street, addressLocality: cfg.office.city, addressRegion: cfg.office.state, postalCode: cfg.office.zip, addressCountry: "US" },
  geo: { "@type": "GeoCoordinates", latitude: cfg.office.lat, longitude: cfg.office.lng },
  areaServed: cities.map(c => ({ "@type": "City", name: `${c.name}, AZ` })),
  parentOrganization: { "@type": "RealEstateAgent", name: cfg.brokerage },
  employee: { "@type": "Person", name: cfg.agent.name, jobTitle: cfg.agent.title },
  knowsAbout: ["Commercial real estate", "Industrial leasing", "Office leasing", "Retail leasing", "Investment property sales", "Commercial land"],
  sameAs: Object.values(cfg.social).filter(Boolean)
};

const markSvg = `<svg class="mark" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" fill="#2E7A6F"/><path d="M0 10H30M0 20H30M10 0V30M20 0V30" stroke="#E8EBEA" stroke-width="1.5"/><rect x="10" y="10" width="10" height="10" fill="#C6D157"/></svg>`;
const lockup = `<a class="lockup" href="${u("/")}" aria-label="${esc(BRAND)}, home">${markSvg}<span class="team">${esc(cfg.siteName)}</span><span class="brk"><span class="at">at</span> ${esc(cfg.brokerage)}</span></a>`;

function layout({ title, description, canonical, body, schema = [], current = "", ogType = "website" }) {
  // Keep titles near 60 characters: add the brand only when it fits. Google shows the site name separately.
  const fullTitle = title.includes(cfg.siteName) || title.length + BRAND.length + 3 > 62 ? title : `${title} | ${BRAND}`;
  const nav = [["/markets/", "Markets"], ["/sales/", "Sales"], ["/blog/", "Insights"], ["/education/", "Education"], ["/valuations/", "Valuations"], ["/contact/", "Contact"]]
    .map(([h, l]) => `<a href="${u(h)}"${current === h ? ' aria-current="page"' : ""}>${l}</a>`).join("");
  return `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(abs(canonical))}">
<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">
<meta name="geo.region" content="US-AZ"><meta name="geo.placename" content="Phoenix Metro, Arizona">
<meta property="og:type" content="${ogType}"><meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(abs(canonical))}"><meta property="og:site_name" content="${esc(BRAND)}">${hasOg ? `<meta property="og:image" content="${SITE}/assets/og.png">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${u("/assets/favicon.svg")}" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.siteName)} Insights" href="${u("/feed.xml")}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${u("/assets/styles.css")}">
${ld({ "@context": "https://schema.org", "@graph": [org, { "@type": "WebSite", "@id": SITE + "/#site", url: SITE + "/", name: BRAND, alternateName: cfg.siteName, publisher: { "@id": SITE + "/#org" } }, ...schema] })}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">${lockup}<nav class="nav" aria-label="Main">${nav}<a class="btn" href="${telHref}">Call ${esc(cfg.agent.phone)}</a></nav></div></header>
<main id="main">${body}</main>
<footer class="site-foot"><div class="wrap">
<div class="foot-grid">
<div>${lockup}<p style="margin-top:1rem">Commercial real estate across Phoenix and the East Valley. All brokerage services are provided through ${esc(cfg.brokerage)}.</p>
<p>${esc(cfg.agent.name)}, ${esc(cfg.agent.title)}<br><a href="${telHref}">${esc(cfg.agent.phone)}</a>${cfg.agent.email ? `<br><a href="mailto:${esc(cfg.agent.email)}">${esc(cfg.agent.email)}</a>` : ""}<br>${esc(cfg.office.street)}, ${esc(cfg.office.city)}, ${cfg.office.state} ${cfg.office.zip}</p></div>
<div><h3>Markets</h3><ul>${cities.map(c => `<li><a href="${u(`/markets/${c.slug}/`)}">${esc(c.name)}</a></li>`).join("")}</ul></div>
<div><h3>Site</h3><ul><li><a href="${u("/blog/")}">Market insights</a></li><li><a href="${u("/education/")}">Education</a></li><li><a href="${u("/sales/")}">Commercial sales reports</a></li><li><a href="${u("/valuations/")}">Valuations and broker price opinions</a></li><li><a href="${u("/about/")}">About the team</a></li><li><a href="${u("/contact/")}">Contact</a></li><li><a href="${u("/feed.xml")}">RSS feed</a></li></ul></div>
</div>
<p class="legal">© ${new Date().getFullYear()} ${esc(cfg.siteName)}. All real estate services provided through ${esc(cfg.brokerage)}. ${esc(cfg.siteName)} operates within ${esc(cfg.brokerage)} and is not a separate brokerage. Market commentary is general information, not legal, tax or investment advice. Equal Housing Opportunity.</p>
</div></footer>
</body></html>`;
}

// ---------- hero map: the Valley's mile grid ----------
function heroMap() {
  const W = 680, H = 540;
  let grid = "";
  for (let x = 0; x <= W; x += 20) grid += `<line class="mile" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
  for (let y = 0; y <= H; y += 20) grid += `<line class="mile" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
  const fwys = [
    ["M0 210 L215 210 Q265 210 265 255 L265 540", "I-10", 20, 202],
    ["M265 262 L680 262", "US 60", 620, 254],
    ["M40 40 L375 40 L375 205 Q375 225 355 225 L320 225 L320 375", "101", 380, 30],
    ["M150 205 L470 185 Q525 182 525 235 L525 375 L265 375", "202", 532, 300],
    ["M525 330 L640 330", "SR 24", 600, 322]
  ];
  const fw = fwys.map(([d, l, lx, ly]) => `<path class="fwy" d="${d}"/><text class="fwy-label" x="${lx}" y="${ly}">${l}</text>`).join("");
  const nodes = cities.map((c, i) => `<a class="node" href="${u(`/markets/${c.slug}/`)}" style="animation-delay:${120 + i * 70}ms" aria-label="${esc(c.name)} commercial real estate">
<circle class="halo" cx="${c.map.x}" cy="${c.map.y}" r="22"/><circle cx="${c.map.x}" cy="${c.map.y}" r="9"/>${(() => { const L = c.map.label || "right"; const [tx, ty, a] = L === "left" ? [c.map.x - 15, c.map.y + 5, "end"] : L === "below" ? [c.map.x, c.map.y + 30, "middle"] : [c.map.x + 15, c.map.y - 12, "start"]; return `<text x="${tx}" y="${ty}" text-anchor="${a}">${esc(c.name)}</text>`; })()}</a>`).join("");
  return `<figure style="margin:0"><svg class="grid-map" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="mapt">
<title id="mapt">Map of the eight markets ${esc(cfg.siteName)} covers, set on the Phoenix area's one-mile road grid</title>
${grid}${fw}
<g class="hq"><rect x="296" y="156" width="10" height="10"/><text x="290" y="165" text-anchor="end">Our office, Camelback Rd</text></g>
${nodes}</svg><figcaption class="map-cap">Every square is one mile of the Valley's road grid. Select a market to see what we cover there.</figcaption></figure>`;
}

// ---------- pieces ----------
const postMeta = p => `${fmtDate(p.date)} · <a class="tag" href="${u(`/markets/${p.city}/`)}">${esc(cityBySlug[p.city]?.name || p.city)}</a>${p.propertyType ? ` · ${esc(titleCase(p.propertyType))}` : ""}`;
const postList = list => list.length
  ? `<ul class="posts">${list.map(p => `<li><div class="meta">${postMeta(p)}</div><h3><a href="${u(`/blog/${p.slug}/`)}">${esc(p.title)}</a></h3><p>${esc(p.metaDescription)}</p></li>`).join("")}</ul>`
  : `<p class="empty">The first market insight posts here tomorrow morning.</p>`;
const crumbs = items => `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([h, l], i) => i < items.length - 1 ? `<a href="${u(h)}">${esc(l)}</a> / ` : esc(l)).join("")}</nav>`;
const crumbLd = items => ({ "@type": "BreadcrumbList", itemListElement: items.map(([h, l], i) => ({ "@type": "ListItem", position: i + 1, name: l, item: abs(h) })) });
const faqLd = faqs => ({ "@type": "FAQPage", mainEntity: faqs.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
const faqHtml = faqs => `<section class="faq"><h2>Common questions</h2>${faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>`;
const ctaBand = (city) => `<section class="section dark"><div class="wrap section-head"><div><h2>Looking for space${city ? ` in ${esc(city)}` : ""}?</h2><p>Tell us the size, use and timing. We'll pull every option that fits, including space that isn't advertised yet.</p></div><div style="display:flex;gap:1rem;flex-wrap:wrap"><a class="btn" href="${telHref}">Call ${esc(cfg.agent.phone)}</a><a class="btn ghost" style="color:#fff;border-color:#fff" href="${u("/contact/")}">Send your requirements</a></div></div></section>`;

// ---------- pages ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(ROOT, "src/assets"), path.join(OUT, "assets"), { recursive: true });
const hasOg = fs.existsSync(path.join(OUT, "assets/og.png"));

// Public sales reports (data/sales, refreshed weekly by scripts/fetch-sales.mjs)
const sales = buildSales({ layout, write, u, abs, esc, crumbs, crumbLd, cfg, BRAND, SITE, telHref, cities, ROOT });
const fmtM = n => n >= 1e9 ? `$${(n / 1e9).toFixed(2).replace(/\.?0+$/, "")} billion` : `$${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million`;

// Home
write("index.html", layout({
  title: `Phoenix Commercial Real Estate | ${BRAND}`,
  description: `Office, industrial, retail and land leasing and sales in Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek and San Tan Valley.`,
  canonical: "/",
  body: `<section class="hero"><div class="wrap"><div>
<h1>Commercial property across Phoenix and the East Valley</h1>
<p class="lede">Office, industrial, retail and land in eight markets, from Scottsdale Airpark to the SR-24 corridor. We represent tenants, landlords, buyers and investors.</p>
<div class="ctas"><a class="btn" href="${telHref}">Call ${esc(cfg.agent.name.split(" ")[0])} at ${esc(cfg.agent.phone)}</a><a class="btn ghost" href="${u("/blog/")}">Read market insights</a></div>
<p class="brokered">Brokerage services provided through <strong>${esc(cfg.brokerage)}</strong>.</p>
</div>${heroMap()}</div></section>
<section class="section"><div class="wrap">
<div class="section-head"><h2>Markets we cover</h2><p>Each market page lists the corridors we watch and the latest analysis for that city.</p></div>
<div class="ledger">${cities.map(c => `<a class="row" href="${u(`/markets/${c.slug}/`)}"><span class="city">${esc(c.name)}<span class="county">${esc(c.county)}</span></span><span>${esc(c.summary)}</span><span class="types">${c.propertyFocus.map(titleCase).join(", ")}</span></a>`).join("")}</div>
</div></section>
<section class="section dark"><div class="wrap">
<div class="section-head"><h2>Who we work for</h2><p>One team for the whole transaction, from the first tour to the signed lease or closing.</p></div>
<div class="services">
<div><h3>Tenants</h3><p>Site search, tour scheduling, lease comparison and negotiation for office, industrial, retail and medical users.</p></div>
<div><h3>Landlords</h3><p>Pricing, marketing and lease-up for single buildings, multi-tenant centers and industrial parks.</p></div>
<div><h3>Buyers and investors</h3><p>Acquisition searches, underwriting support and 1031 replacement property across the Valley.</p></div>
<div><h3>Sellers and land owners</h3><p>Valuation, positioning and disposition of buildings, pad sites and raw land.</p></div>
</div></div></section>
<section class="section"><div class="wrap">
<div class="section-head"><h2>Learn the numbers</h2><p>Plain-English guides with formulas, worked examples and calculators.</p></div>
<ul class="learn-list"><li><a href="${u("/education/cap-rate/")}"><span class="k">Cap rate</span><span class="f">NOI ÷ price. How the market prices income.</span></a></li><li><a href="${u("/education/net-operating-income/")}"><span class="k">Net operating income</span><span class="f">Income minus vacancy and operating costs.</span></a></li><li><a href="${u("/education/cash-on-cash-return/")}"><span class="k">Cash-on-cash return</span><span class="f">What your invested cash earns after the loan.</span></a></li></ul>
</div></section>
<section class="section" style="padding-top:0"><div class="wrap"><div class="value-band"><div><h2>What is your property worth?</h2><p>Request a broker price opinion on your office, industrial, retail or land property. A broker price opinion is not an appraisal.</p></div><a class="btn" href="${u("/valuations/")}">Request a broker price opinion</a></div></div></section>
<section class="section" style="padding-top:0"><div class="wrap">
<div class="section-head"><h2>Latest market insights</h2><p>New analysis every morning on what commercial real estate news means for one of our eight markets.</p></div>
${postList(posts.slice(0, 6))}
<p style="margin-top:2.5rem"><a class="btn ghost" href="${u("/blog/")}">See all insights</a></p>
</div></section>
${ctaBand()}`
}));

// Markets index
write("markets/index.html", layout({
  title: "Commercial Real Estate Markets in Metro Phoenix",
  description: "Commercial real estate coverage for Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek and San Tan Valley, Arizona.",
  canonical: "/markets/", current: "/markets/",
  schema: [crumbLd([["/", "Home"], ["/markets/", "Markets"]])],
  body: `<section class="page-head"><div class="wrap">${crumbs([["/", "Home"], ["/markets/", "Markets"]])}<h1>Markets</h1><p class="lede">Eight cities across Maricopa and Pinal counties, each with its own mix of property types and growth corridors.</p></div></section>
<section class="section"><div class="wrap"><div class="ledger">${cities.map(c => `<a class="row" href="${u(`/markets/${c.slug}/`)}"><span class="city">${esc(c.name)}<span class="county">${esc(c.county)}</span></span><span>${esc(c.summary)}</span><span class="types">${c.propertyFocus.map(titleCase).join(", ")}</span></a>`).join("")}</div></div></section>${ctaBand()}`
}));

// City pages
const cityDesc = c => { for (let n = 3; n >= 0; n--) { const d = `${c.name}, AZ commercial real estate: ${c.propertyFocus.join(", ")} leasing and sales.${n ? ` Corridors include ${c.corridors.slice(0, n).join(", ")}.` : ""}`; if (d.length <= 158 || !n) return d; } };
for (const c of cities) {
  const cityPosts = posts.filter(p => p.city === c.slug);
  const faqs = [
    { q: `Who can help me lease or buy commercial property in ${c.name}, AZ?`, a: `${BRAND} works with tenants, landlords, buyers and investors in ${c.name}. Call ${cfg.agent.name} at ${cfg.agent.phone}.` },
    { q: `What types of commercial property does ${cfg.siteName} handle in ${c.name}?`, a: `In ${c.name} we focus on ${c.propertyFocus.join(", ")} property, for both leasing and sales.` },
    { q: `Which parts of ${c.name} do you cover?`, a: `All of ${c.name}, with close attention to ${c.corridors.slice(0, 4).join(", ")}.` },
    { q: `How do I start a commercial space search in ${c.name}?`, a: `Share your size range, use, budget and move-in date. We'll send a list of matching ${c.name} options, including off-market space, and set up tours.` }
  ];
  const trail = [["/", "Home"], ["/markets/", "Markets"], [`/markets/${c.slug}/`, c.name]];
  write(`markets/${c.slug}/index.html`, layout({
    title: `${c.name}, AZ Commercial Real Estate for Lease & Sale`,
    description: cityDesc(c),
    canonical: `/markets/${c.slug}/`, current: "/markets/",
    schema: [crumbLd(trail), faqLd(faqs), { "@type": "Service", serviceType: "Commercial real estate brokerage", provider: { "@id": SITE + "/#org" }, areaServed: { "@type": "City", name: `${c.name}, AZ`, containedInPlace: { "@type": "AdministrativeArea", name: c.county } } }],
    body: `<section class="page-head"><div class="wrap">${crumbs(trail)}<h1>${esc(c.name)} commercial real estate</h1><p class="lede">${esc(c.summary)}</p></div></section>
<section class="section"><div class="wrap two">
<div><h2>What we cover in ${esc(c.name)}</h2><p>We help with ${c.propertyFocus.map(esc).join(", ")} property in ${esc(c.name)}, for leasing and for sales. Here are the corridors we watch most closely.</p>
<ul class="corridors">${c.corridors.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
${faqHtml(faqs)}</div>
<aside><h2>Talk to us about ${esc(c.name)}</h2><p>${esc(cfg.agent.name)}, ${esc(cfg.agent.title)}<br>${esc(BRAND)}</p><p><a class="big-phone" href="${telHref}">${esc(cfg.agent.phone)}</a></p><p><a class="btn" href="${u("/contact/")}">Send your requirements</a></p><p class="aside-link"><a href="${u("/valuations/")}">What is your ${esc(c.name)} property worth? Request a broker price opinion.</a></p></aside>
</div></section>
${(() => { const xs = (sales.t12 || []).filter(t => t.city === c.slug); return xs.length ? `<section class="section" style="padding-top:0"><div class="wrap"><div class="value-band"><div><h2>${esc(c.name)} commercial sales</h2><p>${xs.length} commercial properties sold in ${esc(c.name)} in the last 12 months for ${fmtM(xs.reduce((s, t) => s + t.price, 0))}, based on recorded deeds. See prices, property types and every sale.</p></div><a class="btn" href="${u(`/sales/${c.slug}/`)}">${esc(c.name)} sales report</a></div></div></section>` : ""; })()}
<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><h2>${esc(c.name)} market insights</h2></div>${postList(cityPosts.slice(0, 9))}</div></section>
${ctaBand(c.name)}`
  }));
}

// Blog index with pagination + city filters
const per = cfg.postsPerPage || 12;
const chips = cur => `<div class="chips" role="navigation" aria-label="Filter by market"><a href="${u("/blog/")}"${!cur ? ' aria-current="page"' : ""}>All markets</a>${cities.map(c => `<a href="${u(`/markets/${c.slug}/`)}">${esc(c.name)}</a>`).join("")}</div>`;
const pages = Math.max(1, Math.ceil(posts.length / per));
for (let i = 0; i < pages; i++) {
  const rel = i === 0 ? "/blog/" : `/blog/page/${i + 1}/`;
  const prev = i === 0 ? "" : (i === 1 ? "/blog/" : `/blog/page/${i}/`);
  const next = i + 1 < pages ? `/blog/page/${i + 2}/` : "";
  write(rel.slice(1) + "index.html", layout({
    title: `Phoenix Commercial Real Estate News and Insights${i ? ` (page ${i + 1})` : ""}`,
    description: "Daily analysis of commercial real estate news and what it means for Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek and San Tan Valley.",
    canonical: rel, current: "/blog/",
    schema: [crumbLd([["/", "Home"], ["/blog/", "Insights"]]), { "@type": "Blog", name: `${cfg.siteName} Market Insights`, url: abs("/blog/"), publisher: { "@id": SITE + "/#org" } }],
    body: `<section class="page-head"><div class="wrap">${crumbs([["/", "Home"], ["/blog/", "Insights"]])}<h1>Market insights</h1><p class="lede">Each morning we take a piece of commercial real estate news and explain what it means for one of our eight markets.</p></div></section>
<section class="section"><div class="wrap">${chips()}${postList(posts.slice(i * per, (i + 1) * per))}
<nav class="pager" aria-label="Pages">${prev ? `<a href="${u(prev)}">Newer posts</a>` : "<span></span>"}${next ? `<a href="${u(next)}">Older posts</a>` : ""}</nav></div></section>`
  }));
}

// Posts
for (const p of posts) {
  const c = cityBySlug[p.city];
  const trail = [["/", "Home"], ["/blog/", "Insights"], [`/blog/${p.slug}/`, p.title]];
  const related = posts.filter(x => x.slug !== p.slug && (x.city === p.city || x.propertyType === p.propertyType)).slice(0, 3);
  const words = p.bodyMarkdown.split(/\s+/).length;
  write(`blog/${p.slug}/index.html`, layout({
    title: p.title, description: p.metaDescription, canonical: `/blog/${p.slug}/`, current: "/blog/", ogType: "article",
    schema: [crumbLd(trail), {
      "@type": "BlogPosting", headline: p.title, description: p.metaDescription, datePublished: p.date, dateModified: p.updated || p.date,
      mainEntityOfPage: abs(`/blog/${p.slug}/`), wordCount: words, keywords: (p.keywords || []).join(", "),
      author: { "@type": "Person", name: cfg.agent.name, jobTitle: cfg.agent.title, worksFor: { "@id": SITE + "/#org" } },
      publisher: { "@id": SITE + "/#org" }, ...(hasOg ? { image: SITE + "/assets/og.png" } : {}),
      about: { "@type": "City", name: `${c?.name || p.city}, AZ` },
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".answer p", ".takeaways"] },
      ...(p.source?.url ? { citation: p.source.url } : {})
    }, ...(p.faqs?.length ? [faqLd(p.faqs)] : [])],
    body: `<div class="wrap article"><article class="article-inner">
${crumbs(trail.slice(0, 2).concat([[`/markets/${p.city}/`, c?.name || p.city]]))}
<h1>${esc(p.title)}</h1>
<p class="byline">By ${esc(cfg.agent.name)}, ${esc(cfg.agent.title)} · ${postMeta(p)}</p>
<section class="answer"><h2>The short answer</h2><p>${esc(p.quickAnswer)}</p></section>
${p.keyTakeaways?.length ? `<h2 style="font-size:1.3rem">Key takeaways</h2><ul class="takeaways">${p.keyTakeaways.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
<div class="prose">${marked.parse(p.bodyMarkdown)}</div>
${p.faqs?.length ? faqHtml(p.faqs) : ""}
${p.source?.url ? `<p class="source">This analysis was prompted by reporting from ${esc(p.source.publisher || "an outside source")}: <a href="${esc(p.source.url)}" rel="nofollow noopener" target="_blank">${esc(p.source.title)}</a>. The commentary above is our own.</p>` : ""}
<div class="author"><div class="mono" aria-hidden="true">${esc(cfg.agent.name.split(" ").map(s => s[0]).join(""))}</div><div><p><strong>${esc(cfg.agent.name)}</strong>, ${esc(cfg.agent.title)}, ${esc(BRAND)}</p><p>Commercial real estate across Phoenix and the East Valley. <a href="${telHref}">${esc(cfg.agent.phone)}</a></p><p>Wondering what your property is worth? <a href="${u("/valuations/")}">Request a broker price opinion</a>.</p></div></div>
</article></div>
${related.length ? `<section class="section"><div class="wrap"><div class="section-head"><h2>Related insights</h2></div>${postList(related)}</div></section>` : ""}
${ctaBand(c?.name)}`
  }));
}

// About
write("about/index.html", layout({
  title: `About ${BRAND}`, description: `${BRAND} is a commercial real estate team led by ${cfg.agent.name}, ${cfg.agent.title}, serving metro Phoenix and the East Valley.`,
  canonical: "/about/", current: "/about/", schema: [crumbLd([["/", "Home"], ["/about/", "About"]])],
  body: `<section class="page-head"><div class="wrap">${crumbs([["/", "Home"], ["/about/", "About"]])}<h1>About ${esc(cfg.siteName)}</h1><p class="lede">A commercial real estate team brokered by ${esc(cfg.brokerage)}, based on Camelback Road in Scottsdale.</p></div></section>
<section class="section"><div class="wrap two"><div class="prose">
<p>${esc(cfg.siteName)} represents tenants, landlords, buyers and investors in office, industrial, retail, medical and land transactions across eight markets: ${cities.map(c => esc(c.name)).join(", ")}.</p>
<p>The team is led by ${esc(cfg.agent.name)}, ${esc(cfg.agent.title)} with ${esc(cfg.brokerage)}. All brokerage services are provided through ${esc(cfg.brokerage)}.</p>
<p>Our market insights explain what regional and national commercial real estate news means for the specific cities and corridors our clients care about.</p></div>
<aside><h2>Office</h2><p>${esc(cfg.office.street)}<br>${esc(cfg.office.city)}, ${cfg.office.state} ${cfg.office.zip}</p><p><a class="big-phone" href="${telHref}">${esc(cfg.agent.phone)}</a></p></aside></div></section>${ctaBand()}`
}));

// Contact
const formAction = cfg.formEndpoint || "";
const hasPhoto = !!cfg.agent.photo && fs.existsSync(path.join(ROOT, "src", cfg.agent.photo));
const contactEmbed = cfg.contactFormUrl ? cfg.contactFormUrl.replace(/\?.*$/, "") + "?embedded=true" : "";
const agentLd = { "@type": "Person", "@id": SITE + "/#agent", name: cfg.agent.name, jobTitle: cfg.agent.title, telephone: "+1-" + cfg.agent.phone, worksFor: { "@id": SITE + "/#org" }, ...(hasPhoto ? { image: abs(cfg.agent.photo) } : {}) };
write("contact/index.html", layout({
  title: `Contact ${BRAND}`, description: `Contact ${cfg.agent.name}, ${BRAND}, about commercial space in Phoenix and the East Valley. Call ${cfg.agent.phone}.`,
  canonical: "/contact/", current: "/contact/", schema: [crumbLd([["/", "Home"], ["/contact/", "Contact"]]), { "@type": "ContactPage", url: abs("/contact/"), about: { "@id": SITE + "/#org" } }, agentLd],
  body: `<section class="page-head"><div class="wrap">${crumbs([["/", "Home"], ["/contact/", "Contact"]])}<h1>Tell us what you need</h1><p class="lede">The fastest way to reach us is a phone call. You can also send your requirements with the form.</p></div></section>
<section class="section"><div class="wrap contact-grid">
<div class="contact-card">${hasPhoto ? `<img class="agent-photo" src="${u(cfg.agent.photo)}" width="640" height="640" alt="${esc(cfg.agent.name)}, ${esc(cfg.agent.title)}, ${esc(BRAND)}">` : ""}<p class="agent-name"><strong>${esc(cfg.agent.name)}</strong><br>${esc(cfg.agent.title)}<br>${esc(BRAND)}</p><p><a class="big-phone" href="${telHref}">${esc(cfg.agent.phone)}</a></p><p>${esc(cfg.office.street)}<br>${esc(cfg.office.city)}, ${cfg.office.state} ${cfg.office.zip}</p></div>
${contactEmbed ? `<div class="bpo-form contact-form"><iframe src="${esc(contactEmbed)}" title="Contact: send your requirements" loading="lazy">Loading the contact form…</iframe>
<p class="form-note">Form not loading? <a href="${esc(cfg.contactFormUrl)}" target="_blank" rel="noopener">Open it in a new tab</a> or call <a href="${telHref}">${esc(cfg.agent.phone)}</a>.</p></div>` : `<form ${formAction ? `action="${esc(formAction)}" method="POST"` : `onsubmit="event.preventDefault();this.querySelector('.form-note').textContent='Online requests are not connected yet. Please call ${esc(cfg.agent.phone)}.'"`}>
<label for="n">Name</label><input id="n" name="name" autocomplete="name" required>
<label for="p">Phone</label><input id="p" name="phone" type="tel" autocomplete="tel" required>
<label for="e">Email</label><input id="e" name="email" type="email" autocomplete="email">
<label for="m">Market</label><select id="m" name="market">${cities.map(c => `<option>${esc(c.name)}</option>`).join("")}<option>Not sure yet</option></select>
<label for="t">I'm looking to</label><select id="t" name="intent"><option>Lease space</option><option>Buy property</option><option>Sell property</option><option>Lease out my property</option><option>Invest</option></select>
<label for="d">Size, use and timing</label><textarea id="d" name="details" rows="4"></textarea>
<button class="btn" type="submit">Send requirements</button><p class="form-note" role="status"></p>
</form>`}</div></section>`
}));

// 404
write("404.html", layout({ title: "Page not found", description: "This page doesn't exist.", canonical: "/404.html",
  body: `<section class="page-head"><div class="wrap"><h1>That page isn't here</h1><p class="lede">It may have moved. Try the <a href="${u("/markets/")}">markets</a> or the latest <a href="${u("/blog/")}">insights</a>.</p></div></section>` }));

// Education guides
const eduUrls = buildEducation({ layout, write, u, abs, esc, crumbs, crumbLd, faqLd, faqHtml, ctaBand, cfg, BRAND, SITE, telHref });

// Valuations / broker price opinions
const valUrls = buildValuations({ layout, write, u, abs, esc, crumbs, crumbLd, faqLd, faqHtml, cfg, BRAND, SITE, telHref, cities });

// ---------- machine-readable files ----------
const urls = ["/", "/markets/", "/blog/", "/about/", "/contact/", ...eduUrls, ...valUrls, ...sales.urls, ...cities.map(c => `/markets/${c.slug}/`), ...posts.map(p => `/blog/${p.slug}/`)];
// Stable "last modified" dates for the sitemap: posts use their own date, pages that list posts use the newest
// post they show, and everything else uses SITE_UPDATED. Bump SITE_UPDATED when page content changes site-wide.
const SITE_UPDATED = "2026-12-14";
const dayOf = p => (p.updated || p.date).slice(0, 10);
const newest = list => list.reduce((m, p) => (dayOf(p) > m ? dayOf(p) : m), "");
const lastmod = url => {
  if (sales.lastmod.has(url)) return sales.lastmod.get(url);
  const post = posts.find(x => `/blog/${x.slug}/` === url);
  if (post) return dayOf(post);
  const city = cities.find(c => `/markets/${c.slug}/` === url);
  const shown = url === "/" || url === "/blog/" ? newest(posts) : city ? newest(posts.filter(p => p.city === city.slug)) : "";
  return shown > SITE_UPDATED ? shown : SITE_UPDATED;
};
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(p => `<url><loc>${abs(p)}</loc><lastmod>${lastmod(p)}</lastmod></url>`).join("\n")}\n</urlset>\n`);
write("robots.txt", `# Search engines and AI assistants are welcome\nUser-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: Claude-SearchBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\nUser-agent: Applebot-Extended\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write("llms.txt", `# ${BRAND}\n\n> ${BRAND} is a commercial real estate team led by ${cfg.agent.name} (${cfg.agent.title}), phone ${cfg.agent.phone}, office at ${cfg.office.street}, ${cfg.office.city}, ${cfg.office.state} ${cfg.office.zip}. It serves tenants, landlords, buyers and investors in office, industrial, retail, medical office and land in ${cities.map(c => c.name).join(", ")}, Arizona.\n\n## Markets\n${cities.map(c => `- [${c.name} commercial real estate](${abs(`/markets/${c.slug}/`)}): ${c.summary}`).join("\n")}\n\n## Education\n${guides.map(g => `- [${g.title}](${abs(`/education/${g.slug}/`)}): ${g.answer}`).join("\n")}\n\n## Valuations\n- [Commercial property valuations and broker price opinions](${abs("/valuations/")}): Request a broker price opinion for a commercial property in ${cities.map(c => c.name).join(", ")}. A broker price opinion is not an appraisal; it is prepared on behalf of ${cfg.brokerage}.\n\n## Commercial sales data (updated weekly from public records)\n- [Phoenix-area commercial property sales](${abs("/sales/")})\n${cities.filter(c => sales.urls.includes(`/sales/${c.slug}/`)).map(c => `- [${c.name} commercial property sales](${abs(`/sales/${c.slug}/`)})`).join("\n")}\n\n## Recent insights\n${posts.slice(0, 30).map(p => `- [${p.title}](${abs(`/blog/${p.slug}/`)}): ${p.quickAnswer}`).join("\n")}\n\n## Contact\n- [Contact page](${abs("/contact/")})\n`);
write("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(cfg.siteName)} Market Insights</title><link>${SITE}/blog/</link><description>Commercial real estate analysis for Phoenix and the East Valley</description>\n${posts.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${abs(`/blog/${p.slug}/`)}</link><guid>${abs(`/blog/${p.slug}/`)}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${esc(p.metaDescription)}</description></item>`).join("\n")}\n</channel></rss>\n`);
if (cfg.customDomain) write("CNAME", cfg.customDomain + "\n");
if (cfg.indexNowKey) write(`${cfg.indexNowKey}.txt`, cfg.indexNowKey); // IndexNow ownership file
write(".nojekyll", "");
console.log(`Built ${urls.length} pages (${posts.length} posts) into dist/`);
