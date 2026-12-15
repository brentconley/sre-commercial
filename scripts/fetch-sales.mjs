// Weekly public sales feed. Run by the GitHub Action every day; it only fetches when a week has passed
// (or FORCE_SALES=1). Pulls recorded commercial sales from the Maricopa County Assessor's public parcel data,
// classifies them by Arizona property use code, combines multi-parcel deeds, and stores them in data/sales/.
// Buyer and seller names are never stored.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES, classify, PUC_WHERE, median, azToday, addDays } from "./salesdata.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data/sales");
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cities.json"), "utf8"));
const MARICOPA = "https://gis.mcassessor.maricopa.gov/arcgis/rest/services/MaricopaDynamicQueryService/MapServer/3/query";
const PINAL_LAYERS = "https://gismaps.pinalcountyaz.gov/webapps/rest/services/Parcels_Webservice/FeatureServer/layers?f=json";
const FIELDS = "APN,DEED_NUMBER,DEED_DATE,SALE_DATE,SALE_PRICE,PUC,PHYSICAL_ADDRESS,PHYSICAL_CITY,PHYSICAL_ZIP,JURISDICTION,LAND_SIZE,CONST_YEAR,LONGITUDE,LATITUDE";
const MIN_PRICE = 25000;           // skips nominal transfers
const BACKFILL_FROM = "2025-01-01";
const LOOKBACK_DAYS = 150;         // prices post weeks after recording, so recheck recent months every run
const RUN_EVERY_DAYS = 6.5;

const today = azToday();
fs.mkdirSync(path.join(DIR, "weeks"), { recursive: true });
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const meta = readJson(path.join(DIR, "meta.json"), { sources: {} });

if (meta.lastRun && !process.env.FORCE_SALES) {
  const days = (Date.now() - Date.parse(meta.lastRun)) / 86400000;
  if (days < RUN_EVERY_DAYS) { console.log(`Sales feed ran ${days.toFixed(1)} days ago. Next run after ${RUN_EVERY_DAYS} days.`); process.exit(0); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function post(url, params, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "SolutionsCommercialSalesFeed/1.0" }, body: new URLSearchParams(params), signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (j.error) throw new Error(JSON.stringify(j.error));
      return j;
    } catch (e) {
      if (i >= tries) throw e;
      console.warn(`Retry ${i} after error: ${e.message}`);
      await sleep(3000 * i);
    }
  }
}

// ---------- Maricopa County ----------
const names = cities.map(c => `'${c.name.toUpperCase()}'`).join(",");
const CITY_WHERE = `(JURISDICTION IN (${names}) OR ((JURISDICTION = 'NO CITY/TOWN' OR JURISDICTION IS NULL) AND PHYSICAL_CITY IN (${names})))`;
const cityByName = Object.fromEntries(cities.map(c => [c.name.toUpperCase(), c.slug]));
const cityOf = a => {
  const j = String(a.JURISDICTION || "").trim().toUpperCase();
  if (cityByName[j]) return cityByName[j];
  const p = String(a.PHYSICAL_CITY || "").trim().toUpperCase();
  return (!j || j === "NO CITY/TOWN") && cityByName[p] ? cityByName[p] : null;
};

async function fetchRange(from, to) { // to is exclusive
  const where = `DEED_DATE >= DATE '${from}' AND DEED_DATE < DATE '${to}' AND SALE_PRICE IS NOT NULL AND ${PUC_WHERE} AND ${CITY_WHERE}`;
  const j = await post(MARICOPA, { f: "json", where, outFields: FIELDS, returnGeometry: "false", orderByFields: "DEED_DATE ASC" });
  const rows = (j.features || []).map(f => f.attributes);
  if (j.exceededTransferLimit || rows.length >= 1000) {
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    if (days <= 1) { console.warn(`More than 1,000 parcels on ${from}; some may be missing.`); return rows; }
    const mid = addDays(from, Math.floor(days / 2));
    return [...await fetchRange(from, mid), ...await fetchRange(mid, to)];
  }
  return rows;
}

const monthIndex = ymd => { const [y, m] = ymd.split("-").map(Number); return y * 12 + m; };
function toParcel(a) {
  const price = Number(String(a.SALE_PRICE ?? "").replace(/[^0-9.]/g, ""));
  if (!(price >= MIN_PRICE && price < 5e9) || !a.DEED_DATE) return null;
  const date = new Date(a.DEED_DATE).toISOString().slice(0, 10);
  if (date > today) return null;
  // The affidavit's sale month is usually the contract month, a few months before recording. A sale month more than
  // a year before the deed (or after it) means the price belongs to an older sale, so skip it.
  const m = /^(\d{2})\/\d{2}\/(\d{4})$/.exec(String(a.SALE_DATE || "").trim());
  const saleMonth = m ? `${m[2]}-${m[1]}` : null;
  if (m) { const lag = monthIndex(date) - monthIndex(`${saleMonth}-01`); if (lag < -1 || lag > 12) return null; }
  const type = classify(a.PUC), city = cityOf(a);
  if (!type || !city) return null;
  const addr = String(a.PHYSICAL_ADDRESS || "").replace(/\s+/g, " ").trim();
  const zip = String(a.PHYSICAL_ZIP || "").trim();
  const street = addr.replace(new RegExp(`\\s*${String(a.PHYSICAL_CITY || "").trim()}\\s*${zip}\\s*$`, "i"), "").trim() || addr;
  const year = Number(a.CONST_YEAR) || null;
  return { apn: String(a.APN || "").trim(), deed: String(a.DEED_NUMBER || "").trim(), date, saleMonth, price, puc: String(a.PUC).trim(), ...type, city,
    street: street.replace(/\b([A-Z])([A-Z]+)\b/g, (s, f, r) => f + r.toLowerCase()).replace(/\b(\d+)(ST|ND|RD|TH)\b/g, (s, n, x) => n + x.toLowerCase()), zip,
    land: Number(a.LAND_SIZE) || 0, year: year && year > 1850 && year <= Number(today.slice(0, 4)) + 1 ? year : null,
    lat: a.LATITUDE ? Math.round(a.LATITUDE * 1e5) / 1e5 : null, lng: a.LONGITUDE ? Math.round(a.LONGITUDE * 1e5) / 1e5 : null };
}

// Every parcel on a deed, including ones outside our property-type filter, so land area and price match the whole deal.
async function deedParcels(deeds) {
  const out = new Map();
  async function run(chunk) {
    const j = await post(MARICOPA, { f: "json", where: `DEED_NUMBER IN (${chunk.map(d => `'${d}'`).join(",")})`, outFields: "APN,DEED_NUMBER,LAND_SIZE", returnGeometry: "false" });
    if (j.exceededTransferLimit && chunk.length > 1) { const h = Math.ceil(chunk.length / 2); await run(chunk.slice(0, h)); await run(chunk.slice(h)); return; }
    for (const f of j.features || []) {
      const a = f.attributes, k = String(a.DEED_NUMBER || "").trim(), e = out.get(k) || { apns: new Set(), land: 0, capped: !!j.exceededTransferLimit };
      if (!e.apns.has(a.APN)) { e.apns.add(a.APN); e.land += Number(a.LAND_SIZE) || 0; }
      out.set(k, e);
    }
  }
  for (let i = 0; i < deeds.length; i += 100) { await run(deeds.slice(i, i + 100)); await sleep(200); }
  return out;
}

// One deed can cover several parcels, each showing the full price: combine them into one sale.
function toTransactions(parcels, deeds = new Map()) {
  const groups = new Map();
  for (const p of parcels) { const k = p.deed || `${p.apn}-${p.date}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  return [...groups.entries()].map(([id, ps]) => {
    const uniq = [...new Map(ps.map(p => [p.apn, p])).values()].sort((a, b) => b.land - a.land);
    const main = uniq[0], deed = deeds.get(main.deed);
    const partial = !!deed && (deed.apns.size > uniq.length || deed.capped); // the price also covers parcels outside our filter
    return { id: `mc-${id}`, county: "Maricopa", date: main.date, saleMonth: main.saleMonth, city: main.city, category: main.category, label: main.label, puc: main.puc,
      price: Math.max(...uniq.map(p => p.price)), street: main.street, zip: main.zip, parcels: uniq.map(p => p.apn),
      deedParcels: deed ? deed.apns.size : uniq.length, partial,
      landSqft: partial ? deed.land : uniq.reduce((s, p) => s + p.land, 0), yearBuilt: main.year, lat: main.lat, lng: main.lng };
  });
}

async function fetchMaricopa(from) {
  const out = [];
  for (let d = from; d <= today; d = addDays(d, 14)) {
    const to = addDays(d, 14) > addDays(today, 1) ? addDays(today, 1) : addDays(d, 14);
    out.push(...await fetchRange(d, to));
    await sleep(300);
  }
  const parcels = out.map(toParcel).filter(Boolean);
  const deeds = await deedParcels([...new Set(parcels.map(p => p.deed).filter(Boolean))]);
  console.log(`Maricopa: ${out.length} parcels returned, ${parcels.length} kept, ${deeds.size} deeds checked`);
  return toTransactions(parcels, deeds);
}

// ---------- Pinal County (checked each run; its server has not been reachable) ----------
async function probePinal() {
  try {
    const r = await fetch(PINAL_LAYERS, { signal: AbortSignal.timeout(20000) });
    const j = await r.json();
    const layers = (j.layers || []).filter(l => /parcel/i.test(l.name)).slice(0, 4).map(l => ({ id: l.id, name: l.name, fields: (l.fields || []).map(f => f.name) }));
    return { reachable: true, checked: today, layers };
  } catch (e) {
    return { reachable: false, checked: today, error: String(e.message || e).slice(0, 200) };
  }
}

// ---------- merge and save ----------
const storeFile = path.join(DIR, "transactions.json");
const store = readJson(storeFile, { transactions: [] });
const byId = new Map(store.transactions.map(t => [t.id, t]));
const firstRun = byId.size === 0;
const from = firstRun ? BACKFILL_FROM : addDays(today, -LOOKBACK_DAYS);

const fetched = await fetchMaricopa(from);
// First run: the 30 days before the newest priced sale count as this week's report; older sales are history.
const newest = fetched.reduce((m, t) => (t.date > m ? t.date : m), "") || today;
let added = 0;
for (const t of fetched) {
  const old = byId.get(t.id);
  if (old) { byId.set(t.id, { ...t, firstSeen: old.firstSeen }); continue; }
  t.firstSeen = firstRun && t.date < addDays(newest, -30) ? "backfill" : today;
  byId.set(t.id, t);
  if (t.firstSeen === today) added++;
}

const all = [...byId.values()].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
const KEYS = ["id", "county", "date", "saleMonth", "firstSeen", "city", "category", "label", "puc", "price", "street", "zip", "parcels", "deedParcels", "partial", "landSqft", "yearBuilt", "lat", "lng"];
fs.writeFileSync(storeFile, `{"source":"Maricopa County Assessor public parcel data","updated":"${today}","count":${all.length},"transactions":[\n` +
  all.map(t => JSON.stringify(Object.fromEntries(KEYS.map(k => [k, t[k] ?? null])))).join(",\n") + "\n]}\n");
const weekIds = all.filter(t => t.firstSeen === today).map(t => t.id); // includes earlier runs today
const weekFile = path.join(DIR, "weeks", `${today}.json`);
const initial = firstRun || !!readJson(weekFile, {}).initial;
fs.writeFileSync(weekFile, JSON.stringify({ date: today, newSales: weekIds.length, initial, ids: weekIds }, null, 1) + "\n");

// Twelve-month summary by city and property type, used by the daily post writer.
const since = addDays(today, -365);
const t12 = all.filter(t => t.date >= since);
const summary = { updated: today, window: { from: since, to: today }, cities: {} };
for (const c of cities) {
  const cs = t12.filter(t => t.city === c.slug);
  summary.cities[c.slug] = { name: c.name, sales: cs.length, volume: cs.reduce((s, t) => s + t.price, 0), types: {} };
  for (const cat of CATEGORIES) {
    const xs = cs.filter(t => t.category === cat.slug);
    if (!xs.length) continue;
    const top = xs.reduce((a, b) => (b.price > a.price ? b : a));
    summary.cities[c.slug].types[cat.slug] = { sales: xs.length, volume: xs.reduce((s, t) => s + t.price, 0), medianPrice: median(xs.map(t => t.price)),
      largest: { street: top.street, price: top.price, date: top.date, label: top.label } };
  }
}
fs.writeFileSync(path.join(DIR, "summary.json"), JSON.stringify(summary, null, 1) + "\n");

meta.lastRun = new Date().toISOString();
meta.sources.maricopa = { checked: today, fetchedFrom: from, transactions: fetched.length, newThisWeek: weekIds.length };
meta.sources.pinal = await probePinal();
fs.writeFileSync(path.join(DIR, "meta.json"), JSON.stringify(meta, null, 1) + "\n");
console.log(`Sales feed: ${all.length} sales stored, ${added} added this run, ${weekIds.length} in this week's report. Pinal reachable: ${meta.sources.pinal.reachable}`);
