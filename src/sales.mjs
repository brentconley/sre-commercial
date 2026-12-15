// Public commercial sales reports built from data/sales (filled weekly by scripts/fetch-sales.mjs).
// No buyer or seller names are published. Outside links are kept to a minimum.
import fs from "node:fs";
import path from "node:path";
import { CATEGORIES, median, addDays } from "../scripts/salesdata.mjs";

const money = n => "$" + Math.round(n).toLocaleString("en-US");
const short = n => n >= 1e9 ? `$${(n / 1e9).toFixed(2).replace(/\.?0+$/, "")} billion` : n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : n >= 1e3 ? `$${Math.round(n / 1e3).toLocaleString("en-US")},000` : money(n);
const acres = sqft => sqft > 0 ? (sqft / 43560 >= 10 ? (sqft / 43560).toFixed(1) : (sqft / 43560).toFixed(2)) : "";
const day = ymd => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const quarter = ymd => `${ymd.slice(0, 4)} Q${Math.floor((Number(ymd.slice(5, 7)) - 1) / 3) + 1}`;
const apnDash = a => /^\d{8}[A-Z]?$/.test(a) ? `${a.slice(0, 3)}-${a.slice(3, 5)}-${a.slice(5)}` : a;
const sum = xs => xs.reduce((s, t) => s + t.price, 0);
const csvCell = v => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function buildSales(h) {
  const { layout, write, u, abs, esc, crumbs, crumbLd, cfg, BRAND, SITE, telHref, cities, ROOT } = h;
  const dir = path.join(ROOT, "data/sales");
  const storeFile = path.join(dir, "transactions.json");
  const lastmod = new Map();
  if (!fs.existsSync(storeFile)) return { urls: [], lastmod };

  const store = JSON.parse(fs.readFileSync(storeFile, "utf8"));
  const all = store.transactions;
  const asOf = store.updated;
  const since = addDays(asOf, -365);
  const t12 = all.filter(t => t.date >= since);
  const cityName = Object.fromEntries(cities.map(c => [c.slug, c.name]));
  const catBy = Object.fromEntries(CATEGORIES.map(c => [c.slug, c]));
  const weeks = fs.existsSync(path.join(dir, "weeks")) ? fs.readdirSync(path.join(dir, "weeks")).filter(f => f.endsWith(".json")).map(f => JSON.parse(fs.readFileSync(path.join(dir, "weeks", f), "utf8"))).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const byId = new Map(all.map(t => [t.id, t]));
  const meta = fs.existsSync(path.join(dir, "meta.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")) : {};
  const latestWeek = weeks[0];
  const salesCities = cities.filter(c => t12.some(t => t.city === c.slug));
  const touched = xs => xs.reduce((m, t) => { const d = t.firstSeen && t.firstSeen !== "backfill" ? t.firstSeen : asOf; return d > m ? d : m; }, "") || asOf;

  // ---------- shared pieces ----------
  const addr = t => {
    const where = t.street ? esc(t.street) : `Parcel ${esc(apnDash(t.parcels[0]))}`;
    const more = t.deedParcels > 1 ? ` <span class="muted">+${t.deedParcels - 1} parcel${t.deedParcels > 2 ? "s" : ""}</span>` : "";
    return where + more;
  };
  const table = (xs, { showCity = false, limit = 0 } = {}) => {
    const rows = limit ? xs.slice(0, limit) : xs;
    if (!rows.length) return `<p class="empty">No sales recorded in this period.</p>`;
    return `<div class="table-wrap"><table class="sales"><thead><tr><th scope="col">Recorded</th><th scope="col">Address</th>${showCity ? '<th scope="col">City</th>' : ""}<th scope="col">Type</th><th scope="col" class="num">Price</th><th scope="col" class="num">Acres</th><th scope="col" class="num">Built</th></tr></thead><tbody>${rows.map(t =>
      `<tr><td>${day(t.date)}</td><td>${addr(t)}</td>${showCity ? `<td>${esc(cityName[t.city] || t.city)}</td>` : ""}<td>${esc(t.label)}</td><td class="num">${money(t.price)}${t.partial ? '<sup title="Price covers other parcels on the same deed">*</sup>' : ""}</td><td class="num">${acres(t.landSqft)}</td><td class="num">${t.yearBuilt || ""}</td></tr>`).join("")}</tbody></table></div>${rows.some(t => t.partial) ? '<p class="note">* The recorded price also covers parcels of another type on the same deed.</p>' : ""}${limit && xs.length > limit ? `<p class="note">Showing the ${limit} most recent of ${xs.length.toLocaleString("en-US")} sales. The CSV file has all of them.</p>` : ""}`;
  };
  const statsGrid = xs => {
    const land = xs.filter(t => t.category === "land" && !t.partial && t.landSqft > 0);
    const ppa = median(land.map(t => t.price / (t.landSqft / 43560)));
    return `<dl class="stat-row"><div><dt>Sales</dt><dd>${xs.length.toLocaleString("en-US")}</dd></div><div><dt>Dollar volume</dt><dd>${short(sum(xs))}</dd></div><div><dt>Median price</dt><dd>${xs.length ? short(median(xs.map(t => t.price))) : "n/a"}</dd></div>${ppa && land.length >= 3 ? `<div><dt>Median land price per acre</dt><dd>${short(ppa)}</dd></div>` : ""}</dl>`;
  };
  const quarters = xs => {
    const qs = [];
    for (let i = 7; i >= 0; i--) { const d = addDays(asOf, -91 * i); const q = quarter(d); if (!qs.includes(q)) qs.push(q); }
    const cur = quarter(asOf);
    return `<div class="table-wrap"><table class="sales"><thead><tr><th scope="col">Quarter</th><th scope="col" class="num">Sales</th><th scope="col" class="num">Dollar volume</th><th scope="col" class="num">Median price</th></tr></thead><tbody>${qs.map(q => { const ys = xs.filter(t => quarter(t.date) === q);
      return `<tr><td>${q}${q === cur ? " (to date)" : ""}</td><td class="num">${ys.length}</td><td class="num">${ys.length ? short(sum(ys)) : "–"}</td><td class="num">${ys.length ? short(median(ys.map(t => t.price))) : "–"}</td></tr>`; }).join("")}</tbody></table></div><p class="note">Prices post three to six weeks after a deed is recorded, so the latest quarter fills in over time.</p>`;
  };
  const breakdown = (xs, key, names, hrefFor) => {
    const groups = [...new Set(xs.map(t => t[key]))].map(k => ({ k, ys: xs.filter(t => t[key] === k) })).sort((a, b) => b.ys.length - a.ys.length);
    return `<div class="table-wrap"><table class="sales"><thead><tr><th scope="col">${key === "city" ? "City" : "Property type"}</th><th scope="col" class="num">Sales</th><th scope="col" class="num">Dollar volume</th><th scope="col" class="num">Median price</th></tr></thead><tbody>${groups.map(({ k, ys }) =>
      `<tr><td>${hrefFor(k) ? `<a href="${u(hrefFor(k))}">${esc(names[k] || k)}</a>` : esc(names[k] || k)}</td><td class="num">${ys.length}</td><td class="num">${short(sum(ys))}</td><td class="num">${short(median(ys.map(t => t.price)))}</td></tr>`).join("")}</tbody></table></div>`;
  };
  const csv = (rel, xs) => {
    const head = ["recorded_date", "sale_month", "city", "category", "property_type", "price", "address", "zip", "parcel_numbers", "parcels_on_deed", "price_covers_other_parcels", "land_sqft", "land_acres", "year_built", "latitude", "longitude"];
    write(rel, [head.join(","), ...xs.map(t => [t.date, t.saleMonth, cityName[t.city] || t.city, catBy[t.category]?.name || t.category, t.label, t.price, t.street, t.zip, t.parcels.map(apnDash).join(" "), t.deedParcels, t.partial ? "yes" : "no", t.landSqft || "", acres(t.landSqft), t.yearBuilt, t.lat, t.lng].map(csvCell).join(","))].join("\n") + "\n");
    return rel;
  };
  const dataset = (name, description, url, file, xs, place) => ({
    "@type": "Dataset", name, description, url: abs(url), isAccessibleForFree: true, creator: { "@id": SITE + "/#org" },
    temporalCoverage: `${since}/${asOf}`, dateModified: asOf, spatialCoverage: { "@type": "Place", name: place },
    variableMeasured: ["Recorded sale price", "Property type", "Land area", "Year built", "Recording date"],
    isBasedOn: "Maricopa County Assessor's Office public parcel data",
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: abs("/" + file) }],
    size: `${xs.length} sales`
  });
  const method = `<section class="method"><h2>About this data</h2><p>Sales come from the Maricopa County Assessor's Office public parcel data, which carries the price reported on each deed's affidavit of property value. We check it every week, keep commercial property types under Arizona's statewide property use codes, combine parcels sold on one deed into a single sale, and leave out transfers under $25,000. Prices post three to six weeks after recording. Some transfers are not open-market sales, so treat any one sale as a starting point. We do not publish buyer or seller names.${meta.sources?.pinal && !meta.sources.pinal.reachable ? " Pinal County sales (San Tan Valley and the Pinal County side of Queen Creek) are not included yet because the county's data service is not available." : ""}</p><p>This is general market information, not an appraisal or a broker price opinion. For a property-specific opinion of value, <a href="${u("/valuations/")}">request a broker price opinion</a> or call <a href="${telHref}">${esc(cfg.agent.phone)}</a>.</p></section>`;
  const head = (trail, h1, lede) => `<section class="page-head"><div class="wrap">${crumbs(trail)}<h1>${esc(h1)}</h1><p class="lede">${lede}</p></div></section>`;
  const urls = [];
  const page = (url, opts, xs) => { write(url.slice(1) + "index.html", layout({ ...opts, canonical: url, current: "/sales/" })); urls.push(url); lastmod.set(url, touched(xs)); };
  const base = [["/", "Home"], ["/sales/", "Sales"]];

  // ---------- overview ----------
  const top = t12.reduce((a, b) => (b.price > (a?.price || 0) ? b : a), null);
  const busiest = salesCities.map(c => ({ c, n: t12.filter(t => t.city === c.slug).length })).sort((a, b) => b.n - a.n)[0];
  const overAnswer = `In the 12 months to ${day(asOf)}, ${t12.length.toLocaleString("en-US")} commercial properties sold in our ${salesCities.length} Maricopa County markets for a combined ${short(sum(t12))}, based on recorded deeds. ${busiest ? `${busiest.c.name} had the most sales (${busiest.n}).` : ""}${top ? ` The largest was a ${top.label.toLowerCase()} in ${cityName[top.city]} at ${short(top.price)}.` : ""}`;
  const allCsv = csv("data/sales/all-12-months.csv", t12);
  const weekNew = latestWeek ? latestWeek.ids.map(id => byId.get(id)).filter(Boolean).sort((a, b) => b.price - a.price) : [];
  page("/sales/", {
    title: "Phoenix Commercial Property Sales: Weekly Report",
    description: `Recorded commercial property sales in Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert and Queen Creek, updated weekly from public records.`,
    schema: [crumbLd(base), dataset("Phoenix-area commercial property sales", overAnswer, "/sales/", allCsv, t12, "Maricopa County, Arizona")],
    body: `${head(base, "Commercial property sales in Phoenix and the East Valley", `Every week we pull newly recorded commercial sales from public records and break them down by city and property type. Updated ${day(asOf)}.`)}
<section class="section"><div class="wrap report">
<section class="answer"><h2>The last 12 months</h2><p>${esc(overAnswer)}</p></section>
${statsGrid(t12)}
${latestWeek ? `<h2>This week's new sales</h2><p>${weekNew.length} sale${weekNew.length === 1 ? "" : "s"} posted to public records in the week of ${day(latestWeek.date)}. <a href="${u(`/sales/weekly/${latestWeek.date}/`)}">See the full weekly report</a>.</p>${table(weekNew, { showCity: true, limit: 10 })}` : ""}
<h2>By city</h2>${breakdown(t12, "city", cityName, k => `/sales/${k}/`)}
<h2>By property type</h2>${breakdown(t12, "category", Object.fromEntries(CATEGORIES.map(c => [c.slug, c.name])), k => `/sales/${k}/`)}
<h2>Quarterly trend</h2>${quarters(t12)}
<p class="download"><a class="btn ghost" href="${u("/" + allCsv)}" download>Download all 12-month sales (CSV)</a></p>
${weeks.length ? `<h2>Weekly reports</h2><ul class="week-list">${weeks.filter(w => w.ids.length).map(w => `<li><a href="${u(`/sales/weekly/${w.date}/`)}">Week of ${day(w.date)}</a> <span class="muted">${w.ids.length} new sale${w.ids.length === 1 ? "" : "s"}</span></li>`).join("")}</ul>` : ""}
${method}
</div></section>`
  }, all);

  // ---------- city pages and city x type pages ----------
  for (const c of salesCities) {
    const xs = t12.filter(t => t.city === c.slug);
    const recent = [...xs].sort((a, b) => b.date.localeCompare(a.date));
    const big = [...xs].sort((a, b) => b.price - a.price);
    const topCat = CATEGORIES.map(k => ({ k, n: xs.filter(t => t.category === k.slug).length })).sort((a, b) => b.n - a.n)[0];
    const answer = `${xs.length.toLocaleString("en-US")} commercial properties sold in ${c.name} in the 12 months to ${day(asOf)}, totaling ${short(sum(xs))} with a median price of ${short(median(xs.map(t => t.price)))}. ${topCat?.n ? `${topCat.k.name} was the most active property type (${topCat.n} sales).` : ""}${big[0] ? ` The largest sale was ${big[0].street ? esc(big[0].street) : "a " + big[0].label.toLowerCase()} at ${short(big[0].price)}.` : ""}`;
    const file = csv(`data/sales/${c.slug}.csv`, recent);
    const trail = [...base, [`/sales/${c.slug}/`, c.name]];
    page(`/sales/${c.slug}/`, {
      title: `${c.name}, AZ Commercial Property Sales Report`,
      description: `${xs.length} recorded commercial sales in ${c.name}, AZ over the last 12 months: prices, property types, quarterly trends and every sale, updated weekly.`,
      schema: [crumbLd(trail), dataset(`${c.name}, AZ commercial property sales`, answer.replace(/<[^>]+>/g, ""), `/sales/${c.slug}/`, file, xs, `${c.name}, Arizona`)],
      body: `${head(trail, `${c.name} commercial property sales`, `Recorded commercial sales in ${esc(c.name)}, updated every week from public records. Data through ${day(asOf)}.${c.slug === "queen-creek" ? " Maricopa County side only for now." : ""}`)}
<section class="section"><div class="wrap report">
<section class="answer"><h2>The short answer</h2><p>${answer}</p></section>
${statsGrid(xs)}
<h2>By property type</h2>${breakdown(xs, "category", Object.fromEntries(CATEGORIES.map(k => [k.slug, k.name])), k => `/sales/${c.slug}/${k}/`)}
<h2>Quarterly trend</h2>${quarters(xs)}
<h2>Largest sales</h2>${table(big, { limit: 10 })}
<h2>Recent sales</h2>${table(recent, { limit: 50 })}
<p class="download"><a class="btn ghost" href="${u("/" + file)}" download>Download ${esc(c.name)} sales (CSV)</a> <a href="${u(`/markets/${c.slug}/`)}">${esc(c.name)} market overview</a></p>
${method}
</div></section>`
    }, xs);

    for (const k of CATEGORIES) {
      const ys = recent.filter(t => t.category === k.slug);
      if (!ys.length) continue;
      const yb = [...ys].sort((a, b) => b.price - a.price);
      const ans = `${ys.length} ${k.slug === "special-purpose" ? "special-purpose" : k.name.toLowerCase()} propert${ys.length === 1 ? "y" : "ies"} sold in ${c.name} in the 12 months to ${day(asOf)}, totaling ${short(sum(ys))}${ys.length > 1 ? ` with a median price of ${short(median(ys.map(t => t.price)))}` : ""}. The largest was ${yb[0].street ? esc(yb[0].street) : "a " + yb[0].label.toLowerCase()} at ${short(yb[0].price)}.`;
      const f = csv(`data/sales/${c.slug}-${k.slug}.csv`, ys);
      const tr = [...trail, [`/sales/${c.slug}/${k.slug}/`, k.name]];
      const others = salesCities.filter(o => o !== c && t12.some(t => t.city === o.slug && t.category === k.slug));
      page(`/sales/${c.slug}/${k.slug}/`, {
        title: `${c.name} ${k.name} Property Sales: Last 12 Months`,
        description: `${ys.length} recorded ${k.plural} sold in ${c.name}, AZ in the last 12 months, with prices, quarterly trends and every sale. Updated weekly.`,
        schema: [crumbLd(tr), dataset(`${c.name}, AZ ${k.name.toLowerCase()} property sales`, ans.replace(/<[^>]+>/g, ""), `/sales/${c.slug}/${k.slug}/`, f, ys, `${c.name}, Arizona`)],
        body: `${head(tr, `${c.name} ${k.name.toLowerCase()} property sales`, `Recorded sales of ${esc(k.plural)} in ${esc(c.name)}, updated weekly. Data through ${day(asOf)}.`)}
<section class="section"><div class="wrap report">
<section class="answer"><h2>The short answer</h2><p>${ans}</p></section>
${statsGrid(ys)}
<h2>Quarterly trend</h2>${quarters(ys)}
<h2>Every sale in the last 12 months</h2>${table(ys, { limit: 200 })}
<p class="download"><a class="btn ghost" href="${u("/" + f)}" download>Download (CSV)</a></p>
${others.length ? `<h2>${esc(k.name)} sales in other cities</h2><ul class="week-list">${others.map(o => `<li><a href="${u(`/sales/${o.slug}/${k.slug}/`)}">${esc(o.name)}</a></li>`).join("")}</ul>` : ""}
${method}
</div></section>`
      }, ys);
    }
  }

  // ---------- property type pages ----------
  for (const k of CATEGORIES) {
    const xs = t12.filter(t => t.category === k.slug).sort((a, b) => b.date.localeCompare(a.date));
    if (!xs.length) continue;
    const big = [...xs].sort((a, b) => b.price - a.price);
    const ans = `${xs.length.toLocaleString("en-US")} ${k.plural} sold across our Maricopa County markets in the 12 months to ${day(asOf)}, totaling ${short(sum(xs))} with a median price of ${short(median(xs.map(t => t.price)))}. The largest was in ${cityName[big[0].city]} at ${short(big[0].price)}.`;
    const f = csv(`data/sales/${k.slug}.csv`, xs);
    const tr = [...base, [`/sales/${k.slug}/`, k.name]];
    page(`/sales/${k.slug}/`, {
      title: `${k.name} Property Sales in Phoenix & East Valley`,
      description: `${xs.length} recorded ${k.plural} sold in Phoenix-area markets over the last 12 months, by city and quarter, with every sale listed. Updated weekly.`,
      schema: [crumbLd(tr), dataset(`Phoenix-area ${k.name.toLowerCase()} property sales`, ans, `/sales/${k.slug}/`, f, xs, "Maricopa County, Arizona")],
      body: `${head(tr, `${k.name} property sales in Phoenix and the East Valley`, `Recorded sales of ${esc(k.plural)}, updated weekly. Data through ${day(asOf)}.`)}
<section class="section"><div class="wrap report">
<section class="answer"><h2>The short answer</h2><p>${esc(ans)}</p></section>
${statsGrid(xs)}
<h2>By city</h2>${breakdown(xs, "city", cityName, ck => `/sales/${ck}/${k.slug}/`)}
<h2>Quarterly trend</h2>${quarters(xs)}
<h2>Largest sales</h2>${table(big, { showCity: true, limit: 10 })}
<h2>Recent sales</h2>${table(xs, { showCity: true, limit: 50 })}
<p class="download"><a class="btn ghost" href="${u("/" + f)}" download>Download (CSV)</a></p>
${method}
</div></section>`
    }, xs);
  }

  // ---------- weekly reports (permanent archive) ----------
  const shown = weeks.filter(w => w.ids.length);
  shown.forEach((w, i) => {
    const xs = w.ids.map(id => byId.get(id)).filter(Boolean).sort((a, b) => b.price - a.price);
    const f = csv(`data/sales/weekly-${w.date}.csv`, xs);
    const tr = [...base, [`/sales/weekly/${w.date}/`, `Week of ${day(w.date)}`]];
    const newer = shown[i - 1], older = shown[i + 1];
    const busiestCity = salesCities.map(c => ({ c, n: xs.filter(t => t.city === c.slug).length })).sort((a, b) => b.n - a.n)[0];
    const ans = `${xs.length} commercial sale${xs.length === 1 ? "" : "s"} totaling ${short(sum(xs))} posted to public records in the week of ${day(w.date)}${busiestCity?.n ? `, led by ${busiestCity.c.name} with ${busiestCity.n}` : ""}.${xs[0] ? ` The largest was a ${xs[0].label.toLowerCase()} in ${cityName[xs[0].city]} at ${short(xs[0].price)}.` : ""}${w.initial ? " This first report covers the 30 days before the newest recorded sale." : ""}`;
    page(`/sales/weekly/${w.date}/`, {
      title: `Commercial Sales Recorded Week of ${day(w.date)}`,
      description: `${xs.length} new commercial property sales in Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert and Queen Creek posted the week of ${day(w.date)}.`,
      schema: [crumbLd(tr), dataset(`Commercial property sales posted the week of ${day(w.date)}`, ans, `/sales/weekly/${w.date}/`, f, xs, "Maricopa County, Arizona")],
      body: `${head(tr, `Commercial sales posted the week of ${day(w.date)}`, `New recorded sales in our Maricopa County markets that appeared in public records this week.`)}
<section class="section"><div class="wrap report">
<section class="answer"><h2>The short answer</h2><p>${esc(ans)}</p></section>
${statsGrid(xs)}
<h2>By city</h2>${breakdown(xs, "city", cityName, ck => `/sales/${ck}/`)}
<h2>By property type</h2>${breakdown(xs, "category", Object.fromEntries(CATEGORIES.map(c => [c.slug, c.name])), ck => `/sales/${ck}/`)}
<h2>Every sale</h2>${table(xs, { showCity: true })}
<p class="download"><a class="btn ghost" href="${u("/" + f)}" download>Download this week (CSV)</a></p>
<nav class="pager" aria-label="Weekly reports">${older ? `<a href="${u(`/sales/weekly/${older.date}/`)}">Week of ${day(older.date)}</a>` : "<span></span>"}${newer ? `<a href="${u(`/sales/weekly/${newer.date}/`)}">Week of ${day(newer.date)}</a>` : ""}</nav>
${method}
</div></section>`
    }, xs);
  });

  return { urls, lastmod, t12, asOf, cityName };
}
