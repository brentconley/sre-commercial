// Tells IndexNow search engines (Bing and others) which pages changed today.
// Run by the GitHub Action after each deploy: reads the live sitemap and submits URLs whose lastmod is today.
import fs from "node:fs";
const cfg = JSON.parse(fs.readFileSync(new URL("../site.config.json", import.meta.url), "utf8"));
if (!cfg.indexNowKey) { console.log("No indexNowKey in site.config.json. Skipping."); process.exit(0); }
const site = cfg.siteUrl.replace(/\/$/, "");
const host = new URL(site).host;
const day = timeZone => new Date().toLocaleDateString("en-CA", { timeZone }); // YYYY-MM-DD
const today = new Set([day("America/Phoenix"), day("UTC")]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let xml = "";
for (let i = 0; i < 4; i++) { // give GitHub Pages a moment to publish the new sitemap
  const r = await fetch(`${site}/sitemap.xml?t=${Date.now()}`);
  if (r.ok) { xml = await r.text(); if ([...today].some(d => xml.includes(`<lastmod>${d}</lastmod>`))) break; }
  await sleep(15000);
}
const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)].filter(m => today.has(m[2])).map(m => m[1]);
if (!urls.length) { console.log("No pages changed today."); process.exit(0); }
const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: cfg.indexNowKey, keyLocation: `${site}/${cfg.indexNowKey}.txt`, urlList: urls.slice(0, 10000) })
});
console.log(`IndexNow: submitted ${urls.length} URL(s), response ${r.status}`);
