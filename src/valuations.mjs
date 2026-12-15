// Valuations / broker price opinion page with an embedded Google Form for requests.
// Arizona: a licensee may give a price opinion as long as it is not called an appraisal
// (A.R.S. 32-3602). BPOs are prepared on behalf of the employing broker (eXp Realty).

const money = n => "$" + Math.round(n).toLocaleString("en-US");
const millions = n => "$" + (Math.round(n / 10000) / 100).toFixed(2).replace(/\.?0+$/, "") + " million";

// Hypothetical income-approach example, same NOI as the education guides' Mesa building
const vx = (() => {
  const noi = 210000, capLow = 0.06, capHigh = 0.065;
  return { noi, capLow, capHigh, high: noi / capLow, low: noi / capHigh };
})();

export const valuationFaqs = [
  { q: "What is a broker price opinion?", a: "A broker price opinion (BPO) is a licensed real estate broker's or agent's estimate of what a property would likely sell or lease for in the current market. It is based on comparable sales, comparable leases, the property's income and local market conditions." },
  { q: "Is a broker price opinion the same as an appraisal?", a: "No. A broker price opinion is not an appraisal. Appraisals are prepared by state-certified or licensed appraisers under appraisal standards, and lenders, courts and tax filings usually require one. A BPO is a market-based opinion from a real estate licensee to help you make decisions about selling, leasing or holding a property." },
  { q: "How do you estimate the value of a commercial property?", a: "We look at recent sales of similar properties in the same submarket, current asking and signed lease rates, and the property's net operating income divided by the cap rates buyers are paying for similar buildings. Where the approaches disagree, we explain why." },
  { q: "What information do you need for a broker price opinion?", a: "The property address is enough to start. A rent roll, lease terms, the last 12 months of income and expenses, building and lot size, occupancy and recent improvements make the opinion more precise." },
  { q: "Which areas do you cover?", a: "We prepare broker price opinions for office, industrial, retail, medical office, multi-tenant and land in Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek and San Tan Valley." },
  { q: "Who prepares the broker price opinion?", a: "Broker price opinions are prepared by licensed members of Solutions Commercial Team on behalf of eXp Realty, the team's brokerage." }
];

export function buildValuations(h) {
  const { layout, write, u, abs, esc, crumbs, crumbLd, faqLd, faqHtml, cfg, BRAND, SITE, telHref, cities } = h;
  const trail = [["/", "Home"], ["/valuations/", "Valuations"]];
  const formUrl = cfg.bpoFormUrl || "";
  const embed = formUrl ? formUrl.replace(/\?.*$/, "") + "?embedded=true" : "";
  const answer = `A broker price opinion (BPO) is a licensed real estate professional's estimate of what a property would likely sell or lease for today, based on comparable sales, comparable leases and the property's income. In Arizona, a broker price opinion is not an appraisal. ${cfg.siteName} prepares them on behalf of ${cfg.brokerage}.`;

  const formBlock = embed
    ? `<div class="bpo-form"><iframe src="${esc(embed)}" title="Contact: request a broker price opinion" loading="lazy">Loading the request form…</iframe>
<p class="form-note">Form not loading? <a href="${esc(formUrl)}" target="_blank" rel="noopener">Open it in a new tab</a> or call <a href="${telHref}">${esc(cfg.agent.phone)}</a>.</p></div>`
    : `<div class="bpo-form"><p>Call <a class="big-phone" href="${telHref}">${esc(cfg.agent.phone)}</a> to request a broker price opinion.</p></div>`;

  write("valuations/index.html", layout({
    title: "Commercial Property Valuations and Broker Price Opinions in Phoenix and the East Valley",
    description: `Find out what your commercial property is likely worth. Request a broker price opinion for office, industrial, retail or land in Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek or San Tan Valley from ${BRAND}.`,
    canonical: "/valuations/", current: "/valuations/",
    schema: [crumbLd(trail), {
      "@type": "Service", "@id": abs("/valuations/") + "#service", name: "Commercial broker price opinion",
      serviceType: "Broker price opinion", description: answer, url: abs("/valuations/"),
      provider: { "@id": SITE + "/#org" },
      areaServed: cities.map(c => ({ "@type": "City", name: `${c.name}, AZ` }))
    }, faqLd(valuationFaqs)],
    body: `<section class="page-head"><div class="wrap">${crumbs(trail)}<h1>What is your property worth?</h1><p class="lede">Request a broker price opinion on an office, industrial, retail or land property in Phoenix or the East Valley. Tell us about the property and ${esc(cfg.agent.name)} will follow up.</p></div></section>
<section class="section"><div class="wrap val-grid">
<div class="val-copy">
<section class="answer"><h2>What a broker price opinion is</h2><p>${esc(answer)}</p></section>
<div class="prose">
<h2>What you get</h2>
<ul>
<li><strong>A likely sale price range</strong> for the property in today's market, not a single number pulled from a database.</li>
<li><strong>A likely lease rate</strong> if you're deciding whether to sell, lease out or hold.</li>
<li><strong>The comparables behind it</strong>: recent sales and leases of similar buildings in the same submarket, and why each one is a fair comparison.</li>
<li><strong>A conversation about timing</strong>: what's moving values in your city right now and what buyers are underwriting.</li>
</ul>

<h2>How we estimate value</h2>
<h3>Sales comparison</h3>
<p>We start with recent sales of similar properties nearby, then adjust for size, age, condition, location, parking, clear height or frontage, depending on the property type.</p>
<h3>Income</h3>
<p>For leased buildings, buyers price the income. We take the property's <a href="${u("/education/net-operating-income/")}">net operating income</a> and divide it by the <a href="${u("/education/cap-rate/")}">cap rates</a> buyers are paying for similar buildings.</p>
<div class="formula" aria-label="Value equals net operating income divided by cap rate"><span class="f-label">Value</span><span>=</span><span class="frac"><span class="num">Net operating income</span><span class="den">Cap rate</span></span></div>
<p>For example, a building with ${money(vx.noi)} of net operating income, in a submarket where similar buildings trade at cap rates of ${(vx.capLow * 100).toFixed(1)}% to ${(vx.capHigh * 100).toFixed(1)}%, points to a value of about ${millions(vx.low)} to ${millions(vx.high)}. Small changes in cap rate move value a lot, which is why the comparables matter.</p>
<h3>Lease comparison</h3>
<p>For vacant buildings, owner-user properties and lease decisions, we compare asking and signed rents for similar space, including who pays taxes, insurance and maintenance under an <a href="${u("/education/nnn-lease/")}">NNN or gross lease</a>.</p>

<h2>When owners ask for one</h2>
<ul>
<li>You're thinking about selling in the next year or two and want a realistic number before you decide.</li>
<li>A lease is coming up for renewal and you want to know market rent.</li>
<li>You're weighing a <a href="${u("/education/1031-exchange/")}">1031 exchange</a> and need to know what you could sell for and buy.</li>
<li>You received an unsolicited offer and want to know if it's fair.</li>
<li>You're reviewing a portfolio or planning with partners.</li>
</ul>

<h2>Helpful to have ready</h2>
<p>The address is enough to start. These make the opinion more precise:</p>
<ul>
<li>Building and lot size, year built and recent improvements</li>
<li>Rent roll and key lease terms, or current occupancy</li>
<li>The last 12 months of income and operating expenses</li>
<li>Anything unusual: deferred maintenance, zoning questions, access or easements</li>
</ul>
</div>
<aside class="bpo-disclosure"><h2>A broker price opinion is not an appraisal</h2><p>A broker price opinion is an estimate of a property's likely selling price or lease rate prepared by a licensed real estate professional. It is not an appraisal and is not prepared under appraisal standards. If you need a value for a lender, a court, an estate or tax filing or another formal purpose, you'll generally need an appraisal from a state-certified or licensed appraiser. We're happy to point you to one.</p><p>Broker price opinions are prepared by licensed members of ${esc(cfg.siteName)} on behalf of ${esc(cfg.brokerage)}.</p></aside>
${faqHtml(valuationFaqs)}
</div>
<div class="val-side" id="request">${formBlock}</div>
</div></section>`
  }));
  return ["/valuations/"];
}
