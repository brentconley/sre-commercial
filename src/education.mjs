// Education section: plain-English guides to cap rate, NOI and cash-on-cash return.
// Every example number is computed here, so the text, tables and calculators always agree.

const money = n => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
const pct = (x, d = 2) => (x * 100).toFixed(d) + "%";
const annualDebtService = (loan, rate, years) => {
  const r = rate / 12, n = years * 12;
  return (loan * r / (1 - Math.pow(1 + r, -n))) * 12;
};

// ---------- the shared worked example: a hypothetical Mesa industrial building ----------
const ex = (() => {
  const pgi = 300000, vacancyRate = 0.05, other = 5000;
  const vacancy = pgi * vacancyRate, egi = pgi - vacancy + other;
  const expenses = [
    ["Property taxes", 32000], ["Insurance", 14000], ["Property management (4% of effective gross income)", egi * 0.04],
    ["Repairs and maintenance", 12000], ["Common-area utilities", 4400], ["Landscaping, admin and other", 6000]
  ];
  const opex = expenses.reduce((s, [, v]) => s + v, 0);
  const noi = egi - opex, price = 3500000;
  return { pgi, vacancyRate, vacancy, other, egi, expenses, opex, noi, price, cap: noi / price };
})();

// Financing scenarios for cash-on-cash
const finance = (noi, price, downPct, costs, rate, years) => {
  const down = price * downPct, loan = price - down, ds = annualDebtService(loan, rate, years);
  const invested = down + costs, cashFlow = noi - ds;
  return { noi, price, downPct, down, costs, loan, rate, years, ds, invested, cashFlow, coc: cashFlow / invested,
    cap: noi / price, constant: ds / loan, allCash: noi / (price + costs) };
};
const coA = finance(ex.noi, ex.price, 0.35, 50000, 0.065, 25);
const coB = finance(180000, 2000000, 0.30, 30000, 0.065, 25);

// DSCR examples
const dscrA = ex.noi / coA.ds, dscrB = coB.noi / coB.ds;
const maxDs = ex.noi / 1.25, maxLoan = maxDs / coA.constant;
// NNN example (10,000 sf industrial)
const nnn = (() => { const sf = 10000, base = 1.10 * 12, charges = 3.00, gross = 15.75;
  return { sf, base, charges, gross, annual: (base + charges) * sf, grossAnnual: gross * sf }; })();
// 1031 example
const x = (() => { const sale = 2000000, costs = 100000, basis = 900000, debt = 600000;
  return { sale, costs, basis, debt, gain: sale - costs - basis, equity: sale - costs - debt, buyA: 2200000, buyB: 1700000, equityB: 1100000 }; })();
const money2 = n => "$" + n.toFixed(2);

// ---------- small building blocks ----------
const formula = (label, top, bottom) => bottom
  ? `<div class="formula" role="math" aria-label="${label} equals ${top} divided by ${bottom}"><span class="f-label">${label} =</span><span class="frac"><span class="num">${top}</span><span class="den">${bottom}</span></span></div>`
  : `<div class="formula" role="math" aria-label="${label} equals ${top}"><span class="f-label">${label} =</span><span class="f-expr">${top}</span></div>`;
const steps = rows => `<table class="steps"><tbody>${rows.map(([k, v, cls]) => `<tr${cls ? ` class="${cls}"` : ""}><th scope="row">${k}</th><td>${v}</td></tr>`).join("")}</tbody></table>`;
const note = `<p class="ex-note">Examples use hypothetical numbers to show the math. They are not quotes of current market rents, prices or cap rates.</p>`;
const field = (id, label, value, opts = "") => `<label for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" value="${value}" ${opts}>`;

// ---------- calculators (vanilla JS, run in the browser) ----------
const calcScript = body => `<script>(()=>{const $=id=>document.getElementById(id),v=id=>parseFloat($(id).value)||0,m=n=>(n<0?"-$":"$")+Math.round(Math.abs(n)).toLocaleString("en-US"),p=(x,d=2)=>isFinite(x)?(x*100).toFixed(d)+"%":"\\u2014";${body}document.querySelectorAll(".calc input").forEach(i=>i.addEventListener("input",run));run();})();</script>`;

const capCalc = `<section class="calc" aria-labelledby="capc"><h2 id="capc">Cap rate calculator</h2><div class="calc-grid"><div>
${field("c-noi", "Net operating income (per year)", Math.round(ex.noi), 'min="0" step="1000"')}
${field("c-price", "Purchase price or value", ex.price, 'min="0" step="10000"')}
</div><div class="calc-out" role="status" aria-live="polite"><p>Cap rate <strong id="c-out">-</strong></p><p class="sub">Value at your NOI and a cap rate of <input id="c-target" type="number" inputmode="decimal" value="6.5" step="0.25" aria-label="Target cap rate percent">% is <strong id="c-val">-</strong></p></div></div></section>
${calcScript(`function run(){const n=v("c-noi"),pr=v("c-price"),t=v("c-target")/100;$("c-out").textContent=p(n/pr);$("c-val").textContent=t>0?m(n/t):"\\u2014";}`)}`;

const noiCalc = `<section class="calc" aria-labelledby="noic"><h2 id="noic">NOI calculator</h2><div class="calc-grid"><div>
${field("n-pgi", "Potential gross rent (per year)", ex.pgi, 'min="0" step="1000"')}
${field("n-vac", "Vacancy and credit loss (%)", ex.vacancyRate * 100, 'min="0" max="100" step="0.5"')}
${field("n-oth", "Other income (per year)", ex.other, 'min="0" step="500"')}
${field("n-opx", "Operating expenses (per year)", Math.round(ex.opex), 'min="0" step="1000"')}
</div><div class="calc-out" role="status" aria-live="polite"><p>Effective gross income <strong id="n-egi">-</strong></p><p>Net operating income <strong id="n-out">-</strong></p><p class="sub">Expense ratio <strong id="n-ratio">-</strong></p></div></div></section>
${calcScript(`function run(){const g=v("n-pgi"),e=g-g*v("n-vac")/100+v("n-oth"),n=e-v("n-opx");$("n-egi").textContent=m(e);$("n-out").textContent=m(n);$("n-ratio").textContent=p(v("n-opx")/e,1);}`)}`;

const cocCalc = `<section class="calc" aria-labelledby="cocc"><h2 id="cocc">Cash-on-cash calculator</h2><div class="calc-grid"><div>
${field("k-price", "Purchase price", coA.price, 'min="0" step="10000"')}
${field("k-noi", "Net operating income (per year)", Math.round(coA.noi), 'min="0" step="1000"')}
${field("k-down", "Down payment (%)", coA.downPct * 100, 'min="0" max="100" step="1"')}
${field("k-cost", "Closing costs, loan fees and upfront repairs", coA.costs, 'min="0" step="1000"')}
${field("k-rate", "Interest rate (%)", coA.rate * 100, 'min="0" step="0.125"')}
${field("k-yrs", "Amortization (years)", coA.years, 'min="1" step="1"')}
</div><div class="calc-out" role="status" aria-live="polite"><p>Cash-on-cash return <strong id="k-out">-</strong></p><p>Annual cash flow <strong id="k-cf">-</strong></p><p class="sub">Cash invested <strong id="k-inv">-</strong><br>Annual debt service <strong id="k-ds">-</strong><br>Cap rate <strong id="k-cap">-</strong> vs. loan constant <strong id="k-const">-</strong></p><p class="lev" id="k-lev"></p></div></div></section>
${calcScript(`function run(){const pr=v("k-price"),n=v("k-noi"),dp=v("k-down")/100,c=v("k-cost"),r=v("k-rate")/100/12,yrs=v("k-yrs")*12,loan=pr*(1-dp),pay=r>0?loan*r/(1-Math.pow(1+r,-yrs)):loan/yrs,ds=pay*12,inv=pr*dp+c,cf=n-ds;$("k-out").textContent=p(cf/inv);$("k-cf").textContent=m(cf);$("k-inv").textContent=m(inv);$("k-ds").textContent=m(ds);const cap=n/pr,k=loan>0?ds/loan:0;$("k-cap").textContent=p(cap);$("k-const").textContent=loan>0?p(k):"\\u2014";$("k-lev").textContent=loan<=0?"All cash: no loan, so cash-on-cash is close to the cap rate.":cap>k?"Positive leverage: the property yields more than the loan costs, so borrowing raises your cash return.":"Negative leverage: the loan costs more per year than the property yields, so borrowing lowers your cash return.";}`)}`;

const dscrCalc = `<section class="calc" aria-labelledby="dscrc"><h2 id="dscrc">DSCR and maximum loan calculator</h2><div class="calc-grid"><div>
${field("d-noi", "Net operating income (per year)", Math.round(ex.noi), 'min="0" step="1000"')}
${field("d-loan", "Loan amount", Math.round(coA.loan), 'min="0" step="10000"')}
${field("d-rate", "Interest rate (%)", coA.rate * 100, 'min="0" step="0.125"')}
${field("d-yrs", "Amortization (years)", coA.years, 'min="1" step="1"')}
${field("d-min", "Lender's minimum DSCR", 1.25, 'min="1" step="0.05"')}
</div><div class="calc-out" role="status" aria-live="polite"><p>DSCR <strong id="d-out">-</strong></p><p>Annual debt service <strong id="d-ds">-</strong></p><p>Maximum loan at the lender's minimum <strong id="d-max">-</strong></p><p class="lev" id="d-msg"></p></div></div></section>
${calcScript(`function run(){const n=v("d-noi"),L=v("d-loan"),r=v("d-rate")/100/12,k=v("d-yrs")*12,mn=v("d-min"),f=r>0?r/(1-Math.pow(1+r,-k))*12:12/k,ds=L*f,d=n/ds;$("d-out").textContent=isFinite(d)?d.toFixed(2)+"x":"\\u2014";$("d-ds").textContent=m(ds);$("d-max").textContent=mn>0?m(n/mn/f):"\\u2014";$("d-msg").textContent=!isFinite(d)?"":d>=mn?"Meets the lender's minimum.":"Below the lender's minimum: borrow less, or find a lower rate or longer amortization.";}`)}`;

const nnnCalc = `<section class="calc" aria-labelledby="nnnc"><h2 id="nnnc">NNN lease cost calculator</h2><div class="calc-grid"><div>
${field("l-sf", "Square feet", nnn.sf, 'min="0" step="100"')}
${field("l-base", "Base rent ($ per sf per month, NNN)", (nnn.base / 12).toFixed(2), 'min="0" step="0.01"')}
${field("l-nnn", "NNN charges ($ per sf per year)", nnn.charges.toFixed(2), 'min="0" step="0.05"')}
${field("l-gross", "Gross quote to compare ($ per sf per year, optional)", nnn.gross.toFixed(2), 'min="0" step="0.05"')}
</div><div class="calc-out" role="status" aria-live="polite"><p>Total cost per month <strong id="l-mo">-</strong></p><p>Total cost per year <strong id="l-yr">-</strong></p><p class="sub">All-in rate <strong id="l-rate">-</strong> per sf per year</p><p class="lev" id="l-cmp"></p></div></div></section>
${calcScript(`function run(){const sf=v("l-sf"),b=v("l-base")*12,c=v("l-nnn"),g=v("l-gross"),yr=(b+c)*sf;$("l-mo").textContent=m(yr/12);$("l-yr").textContent=m(yr);$("l-rate").textContent="$"+(b+c).toFixed(2);if(g>0){const d=yr-g*sf;$("l-cmp").textContent="The gross quote costs "+m(g*sf)+" a year, so the NNN space costs "+m(Math.abs(d))+(d>=0?" more.":" less.");}else{$("l-cmp").textContent="";}}`)}`;

const xchCalc = `<section class="calc" aria-labelledby="xchc"><h2 id="xchc">1031 deadline calculator</h2><div class="calc-grid"><div>
<label for="x-date">Date your sale closed</label><input id="x-date" type="date" value="2027-03-15">
</div><div class="calc-out" role="status" aria-live="polite"><p>Identify replacement property by <strong id="x-45">-</strong></p><p>Close on replacement property by <strong id="x-180">-</strong></p><p class="lev" id="x-note"></p></div></div></section>
<script>(()=>{const $=id=>document.getElementById(id),fmt=d=>d.toLocaleDateString("en-US",{weekday:"short",month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});function run(){const s=$("x-date").value;if(!s){$("x-45").textContent=$("x-180").textContent="\\u2014";$("x-note").textContent="";return;}const d=new Date(s+"T00:00:00Z"),a=new Date(d.getTime()+45*864e5),b=new Date(d.getTime()+180*864e5),tax=new Date(Date.UTC(d.getUTCFullYear()+1,3,15));$("x-45").textContent=fmt(a);$("x-180").textContent=fmt(b);$("x-note").textContent=b>tax?"Day 180 falls after April 15 of next year. Individual filers usually need to extend their tax return to keep the full 180 days. Confirm with your tax advisor.":"Deadlines don't move for weekends or holidays.";}$("x-date").addEventListener("input",run);run();})();</script>`;

// ---------- the guides ----------
export const guides = [
  {
    slug: "cap-rate",
    tag: "Formula, examples, calculator",
    short: "Cap rate",
    title: "Cap Rate Formula and Examples for Commercial Real Estate",
    h1: "Cap rate: formula, examples and how to use it",
    description: "How to calculate a capitalization rate (cap rate) for commercial property, with worked examples, a free calculator and the mistakes to avoid. From Solutions Commercial Team at eXp Realty.",
    lede: "The cap rate is the quickest way to compare what a commercial property earns against what it costs.",
    answer: `A cap rate (capitalization rate) is a property's net operating income divided by its price or value. A building with ${money(ex.noi)} of NOI that sells for ${money(ex.price)} has a ${pct(ex.cap)} cap rate. It measures the unlevered yield, so it ignores financing.`,
    takeaways: [
      "Cap rate = net operating income ÷ property value.",
      "Rearranged, value = NOI ÷ cap rate, which is how brokers and appraisers estimate value from comparable sales.",
      "A small change in cap rate moves value a lot, so check the NOI and the comparables behind any quoted cap rate.",
      "Cap rate ignores debt, future rent growth and big capital costs. Pair it with cash-on-cash return and a full cash flow model."
    ],
    body: () => {
      const g = 150000, caps = [0.06, 0.065, 0.07];
      return `
<h2>The cap rate formula</h2>
${formula("Cap rate", "Net operating income", "Purchase price or value")}
<p>You can rearrange the same formula two ways:</p>
<ul><li><strong>Value</strong> = NOI ÷ cap rate</li><li><strong>NOI</strong> = value × cap rate</li></ul>
<p>Always use <a href="../net-operating-income/">net operating income</a>: income after vacancy and operating expenses, but before loan payments, depreciation and income taxes.</p>

<h2>Example 1: what cap rate am I buying at?</h2>
<p>Take a hypothetical 20,000-square-foot industrial building in Mesa with ${money(ex.noi)} of annual NOI (see how that NOI is built in the <a href="../net-operating-income/">NOI guide</a>). The asking price is ${money(ex.price)}.</p>
${steps([["Net operating income", money(ex.noi)], ["Purchase price", money(ex.price)], ["Cap rate = NOI ÷ price", `${money(ex.noi)} ÷ ${money(ex.price)} = <strong>${pct(ex.cap)}</strong>`, "total"]])}

<h2>Example 2: what is the property worth?</h2>
<p>A hypothetical neighborhood retail center in Gilbert produces ${money(g)} of NOI. If recent sales of similar centers closed around a 6.5% cap rate, the estimated value is:</p>
${steps([["Net operating income", money(g)], ["Market cap rate from comparable sales", "6.50%"], ["Value = NOI ÷ cap rate", `${money(g)} ÷ 0.065 = <strong>${money(g / 0.065)}</strong>`, "total"]])}

<h2>Why small cap rate changes matter</h2>
<p>Using the same ${money(g)} of NOI, here is the value at three cap rates. Half a point is worth hundreds of thousands of dollars.</p>
<table class="steps compare"><thead><tr><th scope="col">Cap rate</th><th scope="col">Value</th><th scope="col">Change vs. 6.5%</th></tr></thead><tbody>
${caps.map(c => `<tr><td>${pct(c)}</td><td>${money(g / c)}</td><td>${c === 0.065 ? "-" : (c < 0.065 ? "+" : "") + money(g / c - g / 0.065)}</td></tr>`).join("")}
</tbody></table>
<p>That is why buyers and sellers negotiate hard over which comparables, and whose NOI, set the cap rate. A lower cap rate means a higher price for the same income.</p>

${capCalc}

<h2>What a cap rate does and doesn't tell you</h2>
<p>A cap rate is a snapshot of one year's income against price. It reflects how the market prices risk: lease length, tenant credit, building age, location and property type all push it up or down. It does not show:</p>
<ul><li>How financing changes your return. Use <a href="../cash-on-cash-return/">cash-on-cash return</a> for that.</li><li>Rent growth or lease rollover in future years.</li><li>Large capital costs like a roof or HVAC replacement.</li></ul>

<h2>Common cap rate mistakes</h2>
<ul>
<li><strong>Using pro forma NOI as if it were actual.</strong> Ask whether the cap rate is based on in-place income or projected income after lease-up.</li>
<li><strong>Subtracting loan payments.</strong> Debt service is not an operating expense. Taking it out of NOI makes the cap rate meaningless.</li>
<li><strong>Comparing different property types.</strong> Industrial, office, retail and multifamily trade at different cap rates for different reasons.</li>
<li><strong>Using asking prices.</strong> Comparable cap rates should come from closed sales, not listings.</li>
</ul>`;
    },
    faqs: [
      { q: "What is a good cap rate for commercial real estate?", a: "There is no single good cap rate. It depends on property type, location, lease term, tenant strength and interest rates. A higher cap rate means more income per dollar of price but usually more risk. Compare against recent closed sales of similar properties in the same area." },
      { q: "Does a higher cap rate mean a better investment?", a: "Not necessarily. A higher cap rate pays more income per dollar today, but it often reflects shorter leases, weaker tenants, an older building or a less desirable location." },
      { q: "Is cap rate the same as return on investment?", a: "No. Cap rate measures unlevered yield in one year. Your actual return also depends on financing, rent growth, capital costs and the eventual sale price." },
      { q: "How do interest rates affect cap rates?", a: "Over time, cap rates and interest rates tend to move in the same direction, because buyers compare property yields to borrowing costs and bond yields. They do not move one-for-one, and other factors like rent growth also matter." }
    ]
  },
  {
    slug: "net-operating-income",
    tag: "Formula, examples, calculator",
    short: "Net operating income",
    title: "Net Operating Income (NOI): Formula and Example",
    h1: "Net operating income (NOI): what's in it and how to calculate it",
    description: "How to calculate net operating income for commercial property, what counts as an operating expense, a worked example and a free NOI calculator. From Solutions Commercial Team at eXp Realty.",
    lede: "NOI is the income a property produces after operating costs and before any loan. Cap rate and value both start here.",
    answer: `Net operating income is effective gross income minus operating expenses. In our example, a building with ${money(ex.egi)} of effective gross income and ${money(ex.opex)} of operating expenses has ${money(ex.noi)} of NOI. NOI leaves out loan payments, depreciation and income taxes.`,
    takeaways: [
      "NOI = effective gross income − operating expenses.",
      "Effective gross income = potential rent − vacancy and credit loss + other income.",
      "Loan payments, depreciation, income taxes and most capital improvements are not operating expenses.",
      "A dollar of NOI at a 6.5% cap rate is worth about $15 of value, so NOI accuracy matters."
    ],
    body: () => `
<h2>The NOI formula</h2>
${formula("NOI", "Effective gross income − Operating expenses")}
<p>Effective gross income (EGI) is what the property actually collects:</p>
${steps([["Potential gross rent", "Rent if 100% leased and every tenant pays"], ["− Vacancy and credit loss", "Empty space and unpaid rent"], ["+ Other income", "Parking, signage, storage, reimbursements"], ["= Effective gross income", "What actually comes in", "total"]])}

<h2>Worked example: a hypothetical Mesa industrial building</h2>
${steps([
  ["Potential gross rent", money(ex.pgi)],
  [`Vacancy and credit loss (${pct(ex.vacancyRate, 0)})`, "−" + money(ex.vacancy)],
  ["Other income", "+" + money(ex.other)],
  ["Effective gross income", money(ex.egi), "sub"],
  ...ex.expenses.map(([k, val]) => [k, "−" + money(val)]),
  ["Total operating expenses", "−" + money(ex.opex), "sub"],
  ["Net operating income", `<strong>${money(ex.noi)}</strong>`, "total"]
])}
<p>Operating expenses here are ${pct(ex.opex / ex.egi, 1)} of effective gross income. At the ${money(ex.price)} price used in the <a href="../cap-rate/">cap rate guide</a>, this NOI works out to a ${pct(ex.cap)} cap rate.</p>

<h2>What counts as an operating expense?</h2>
<div class="two-col"><div><h3>Included in NOI</h3><ul><li>Property taxes</li><li>Insurance</li><li>Utilities the owner pays</li><li>Repairs and routine maintenance</li><li>Property management fees</li><li>Common-area maintenance, landscaping, janitorial</li></ul></div>
<div><h3>Left out of NOI</h3><ul><li>Mortgage principal and interest</li><li>Depreciation</li><li>Owner's income taxes</li><li>Major capital improvements (new roof, parking lot)</li><li>Tenant improvements and leasing commissions, in most analyses</li></ul></div></div>
<p>Practice varies on capital reserves. Some buyers and lenders subtract a reserve before NOI, others below it. Ask which method a seller used.</p>

<h2>How lease type changes NOI</h2>
<p>In a triple net (NNN) lease, tenants pay or reimburse property taxes, insurance and common-area costs. The owner either never pays those costs or collects them back as reimbursement income, so NOI is closer to base rent. In a gross or full-service lease, the owner pays them out of a higher rent. To compare buildings fairly, calculate NOI the same way for each.</p>

${noiCalc}

<h2>Common NOI mistakes</h2>
<ul>
<li><strong>Skipping vacancy.</strong> Even a fully leased building should carry a vacancy and credit allowance for underwriting.</li>
<li><strong>Leaving out management.</strong> If an owner self-manages, buyers and lenders still charge a market management fee.</li>
<li><strong>Counting one-time income.</strong> Lease termination fees and back rent are not repeatable NOI.</li>
<li><strong>Using last year's taxes after a sale.</strong> A sale can change the assessed value. Ask how a new price affects the tax bill.</li>
</ul>`,
    faqs: [
      { q: "Does NOI include mortgage payments?", a: "No. Net operating income is calculated before any loan payments, so two buyers using different financing see the same NOI for the same property." },
      { q: "Is NOI the same as cash flow?", a: "No. Cash flow is NOI minus debt service and usually capital reserves. A property can have strong NOI and weak cash flow if the loan payment is large." },
      { q: "Are capital expenditures part of NOI?", a: "Major capital improvements are usually left out of NOI and handled as reserves or separate line items. Practice varies, so check how any NOI figure you are given treats them." },
      { q: "How does NOI relate to property value?", a: "Value is NOI divided by the market cap rate. Raising NOI by cutting costs or raising rents increases value by NOI ÷ cap rate." }
    ]
  },
  {
    slug: "cash-on-cash-return",
    tag: "Formula, leverage, calculator",
    short: "Cash-on-cash return",
    title: "Cash-on-Cash Return: Formula and Examples",
    h1: "Cash-on-cash return: formula, examples and leverage",
    description: "How to calculate cash-on-cash return on commercial property, with worked examples, positive vs. negative leverage and a free calculator. From Solutions Commercial Team at eXp Realty.",
    lede: "Cash-on-cash return shows what your own invested cash earns each year after the loan is paid.",
    answer: `Cash-on-cash return is annual pre-tax cash flow divided by the total cash you invested. If you invest ${money(coB.invested)} and the property produces ${money(coB.cashFlow)} a year after loan payments, your cash-on-cash return is ${pct(coB.coc)}. Unlike the cap rate, it includes the effect of financing.`,
    takeaways: [
      "Cash-on-cash return = annual pre-tax cash flow ÷ total cash invested.",
      "Cash flow = NOI − annual debt service (and any capital reserves you hold back).",
      "Cash invested = down payment + closing costs + loan fees + upfront repairs.",
      "If the loan constant is higher than the cap rate, borrowing lowers your cash-on-cash return (negative leverage)."
    ],
    body: () => `
<h2>The cash-on-cash formula</h2>
${formula("Cash-on-cash return", "Annual pre-tax cash flow", "Total cash invested")}
${steps([["Annual pre-tax cash flow", "NOI − annual debt service − capital reserves"], ["Total cash invested", "Down payment + closing costs + loan fees + upfront repairs"]])}

<h2>Example A: a 6% cap rate with today's loan costs</h2>
<p>Back to the hypothetical Mesa industrial building: ${money(coA.noi)} of NOI at a ${money(coA.price)} price (a ${pct(coA.cap)} cap rate). The buyer puts ${pct(coA.downPct, 0)} down and borrows the rest at ${pct(coA.rate)} on a ${coA.years}-year amortization.</p>
${steps([
  ["Down payment", money(coA.down)], ["Closing costs and loan fees", "+" + money(coA.costs)], ["Total cash invested", money(coA.invested), "sub"],
  ["Loan amount", money(coA.loan)], ["Annual debt service", money(coA.ds)],
  ["NOI", money(coA.noi)], ["Annual cash flow = NOI − debt service", money(coA.cashFlow), "sub"],
  ["Cash-on-cash return", `${money(coA.cashFlow)} ÷ ${money(coA.invested)} = <strong>${pct(coA.coc)}</strong>`, "total"]
])}
<p>Paying all cash (${money(coA.price + coA.costs)} including costs), the same building would return about ${pct(coA.allCash)}. The loan <em>lowered</em> the cash return, because its annual cost, ${pct(coA.constant)} of the loan amount, is higher than the ${pct(coA.cap)} the property yields. That's called negative leverage.</p>

<h2>Example B: when leverage helps</h2>
<p>Now a hypothetical older flex building with ${money(coB.noi)} of NOI at ${money(coB.price)}, a ${pct(coB.cap)} cap rate. Same loan terms, ${pct(coB.downPct, 0)} down.</p>
${steps([
  ["Total cash invested", `${money(coB.down)} down + ${money(coB.costs)} costs = ${money(coB.invested)}`],
  ["Annual debt service on " + money(coB.loan), money(coB.ds)],
  ["Annual cash flow", `${money(coB.noi)} − ${money(coB.ds)} = ${money(coB.cashFlow)}`, "sub"],
  ["Cash-on-cash return", `<strong>${pct(coB.coc)}</strong>`, "total"]
])}
<p>All cash, this property would return about ${pct(coB.allCash)}. Because the ${pct(coB.cap)} cap rate is above the ${pct(coB.constant)} loan constant, borrowing raises the cash return. That's positive leverage.</p>

<h2>The leverage test in one line</h2>
<p>Divide the annual loan payment by the loan amount to get the <strong>loan constant</strong>. If the cap rate is higher than the loan constant, debt increases your cash-on-cash return. If it's lower, debt reduces it, even though it lets you buy with less cash.</p>

${cocCalc}

<h2>Common cash-on-cash mistakes</h2>
<ul>
<li><strong>Forgetting closing costs and loan fees.</strong> They are part of the cash you invested.</li>
<li><strong>Ignoring reserves.</strong> Roofs, HVAC and parking lots wear out. Holding back a reserve gives a truer cash flow.</li>
<li><strong>Counting principal paydown as cash flow.</strong> Paying down the loan builds equity, but it's not cash in your pocket this year.</li>
<li><strong>Comparing it to IRR.</strong> Cash-on-cash is one year, before taxes. Internal rate of return covers the whole hold, including the sale.</li>
</ul>`,
    faqs: [
      { q: "What is the difference between cap rate and cash-on-cash return?", a: "Cap rate measures the property's yield as if bought with all cash. Cash-on-cash return measures the yield on the cash you actually invest after loan payments, so it changes with your financing." },
      { q: "What is a good cash-on-cash return for commercial real estate?", a: "It depends on the property's risk, your financing and your other options. Compare it with what the same cash could earn elsewhere, and check whether the loan constant is above or below the cap rate." },
      { q: "Does cash-on-cash return include loan principal paydown?", a: "No. It counts only cash flow received. Principal paydown increases your equity, which shows up in total return measures like IRR." },
      { q: "Is cash-on-cash return before or after taxes?", a: "It is normally calculated before income taxes. Depreciation and tax treatment vary by investor, so speak with a tax professional about your after-tax return." }
    ]
  }
  ,
  {
    slug: "debt-service-coverage-ratio",
    short: "Debt service coverage ratio (DSCR)",
    tag: "Formula, loan sizing, calculator",
    title: "Debt Service Coverage Ratio (DSCR): Formula and Examples",
    h1: "Debt service coverage ratio (DSCR): how lenders size your loan",
    description: "How to calculate DSCR for a commercial property loan, what lenders typically require, how DSCR caps your loan amount, and a free DSCR calculator. From Solutions Commercial Team at eXp Realty.",
    lede: "DSCR tells a lender how comfortably a property's income covers its loan payments, and often decides how much you can borrow.",
    answer: `The debt service coverage ratio (DSCR) is a property's net operating income divided by its annual loan payments. A building with ${money(ex.noi)} of NOI and ${money(coA.ds)} of annual debt service has a DSCR of ${dscrA.toFixed(2)}x. Many commercial lenders look for at least 1.20x to 1.35x, so DSCR often limits the loan size.`,
    takeaways: [
      "DSCR = net operating income ÷ annual debt service (principal and interest).",
      "1.00x means the income exactly covers the loan payment, with no cushion.",
      "Many commercial lenders want 1.20x to 1.35x, and 1.25x is a common benchmark. Requirements vary by lender, property type and market.",
      "When rates are high, DSCR rather than loan-to-value often sets your maximum loan."
    ],
    body: () => `
<h2>The DSCR formula</h2>
${formula("DSCR", "Net operating income", "Annual debt service")}
<p>Annual debt service is the full year of principal and interest payments. Lenders usually calculate their own <a href="../net-operating-income/">NOI</a>, often with a vacancy allowance, a management fee and reserves, so their number can be lower than a seller's.</p>
${steps([["Below 1.00x", "Income does not cover the loan payment"], ["1.00x", "Income exactly covers the payment"], ["1.20x to 1.35x", "Common lender minimums for stabilized commercial property"], ["Above 1.50x", "A comfortable cushion"]])}

<h2>Example 1: will the bank make this loan?</h2>
<p>The hypothetical Mesa industrial building from our other guides has ${money(ex.noi)} of NOI. The buyer asks for a ${money(coA.loan)} loan (${pct(coA.loan / ex.price, 0)} of the ${money(ex.price)} price) at ${pct(coA.rate)} on a ${coA.years}-year amortization.</p>
${steps([["Net operating income", money(ex.noi)], ["Annual debt service on " + money(coA.loan), money(coA.ds)], ["DSCR = NOI ÷ debt service", `${money(ex.noi)} ÷ ${money(coA.ds)} = <strong>${dscrA.toFixed(2)}x</strong>`, "total"]])}
<p>At ${dscrA.toFixed(2)}x, the loan falls short of a 1.25x requirement even though the loan-to-value looks reasonable.</p>

<h2>Example 2: the most the lender will lend</h2>
<p>Work backward from the lender's minimum. At 1.25x, the property can support annual payments of no more than NOI ÷ 1.25.</p>
${steps([["Maximum annual debt service", `${money(ex.noi)} ÷ 1.25 = ${money(maxDs)}`], ["Loan constant (annual payment per $1 of loan)", pct(coA.constant) + " (rounded)"], ["Maximum loan = maximum debt service ÷ loan constant", `<strong>${money(maxLoan)}</strong>`, "total"], ["Loan-to-value at that amount", pct(maxLoan / ex.price, 0)]])}
<p>The buyer would need about ${money(coA.loan - maxLoan)} more cash than planned, or a lower price, a lower rate or a longer amortization. This is why DSCR often decides the deal when rates are high.</p>

<h2>Example 3: a stronger property</h2>
<p>The hypothetical flex building from the <a href="../cash-on-cash-return/">cash-on-cash guide</a> has ${money(coB.noi)} of NOI and a ${money(coB.loan)} loan on the same terms.</p>
${steps([["DSCR", `${money(coB.noi)} ÷ ${money(coB.ds)} = <strong>${dscrB.toFixed(2)}x</strong>`, "total"]])}
<p>That clears a 1.25x minimum with room to spare, so the lender's loan-to-value limit is more likely to be the constraint.</p>

${dscrCalc}

<h2>What changes DSCR</h2>
<ul>
<li><strong>Interest rate and amortization.</strong> A higher rate or a shorter amortization raises the payment and lowers DSCR.</li>
<li><strong>Interest-only periods.</strong> They lower the payment at first, but lenders often test DSCR on the amortizing payment too.</li>
<li><strong>Lease rollover.</strong> A big tenant leaving soon can cut the NOI a lender will count.</li>
<li><strong>Underwritten expenses.</strong> Lenders may add management fees and reserves that the seller left out.</li>
</ul>`,
    faqs: [
      { q: "What is a good DSCR for a commercial property loan?", a: "Many commercial lenders look for at least 1.20x to 1.35x on stabilized property, and 1.25x is a common benchmark. Riskier property types and lenders can require more. Ask each lender for its specific minimum." },
      { q: "What does a DSCR of 1.25x mean?", a: "The property's net operating income is 25% more than its annual loan payments. For every $1.00 of debt service, the property earns $1.25." },
      { q: "How do I increase my DSCR?", a: "Raise NOI through rent increases or lower expenses, or reduce the annual payment with a smaller loan, a lower rate or a longer amortization." },
      { q: "Is DSCR the same as debt yield?", a: "No. DSCR compares NOI to the loan payment. Debt yield compares NOI to the loan amount, so it ignores the interest rate and amortization. Some lenders test both." }
    ]
  },
  {
    slug: "nnn-lease",
    short: "NNN (triple net) lease",
    tag: "Lease types, cost calculator",
    title: "What Is a NNN (Triple Net) Lease? Costs, Types and Examples",
    h1: "NNN (triple net) leases: what tenants pay and how to compare them",
    description: "What a triple net (NNN) lease is, how it compares with gross and modified gross leases, how to calculate your total occupancy cost, and a free NNN lease cost calculator. From Solutions Commercial Team at eXp Realty.",
    lede: "In a NNN lease the tenant pays base rent plus its share of property taxes, insurance and common-area costs. Here is how to compare it with other lease types.",
    answer: `In a triple net (NNN) lease, the tenant pays base rent plus its share of the property's taxes, insurance and common-area maintenance. A 10,000-square-foot space at ${money2(nnn.base)} per square foot per year NNN, with ${money2(nnn.charges)} of NNN charges, costs about ${money(nnn.annual)} a year, or ${money(nnn.annual / 12)} a month.`,
    takeaways: [
      "NNN = base rent + the tenant's share of property taxes, insurance and common-area maintenance (CAM).",
      "Gross and full-service leases fold those costs into one rent, so compare total occupancy cost, not the headline rate.",
      "NNN charges are estimates paid monthly and trued up once a year in a reconciliation.",
      "Ask for an expense history, caps on controllable costs and audit rights before you sign."
    ],
    body: () => `
<h2>Lease types at a glance</h2>
<table class="steps lease"><thead><tr><th scope="col">Lease type</th><th scope="col">Tenant usually pays on top of rent</th></tr></thead><tbody>
<tr><td>Gross or full service</td><td>Little or nothing. The landlord's costs are built into the rent.</td></tr>
<tr><td>Modified gross</td><td>Some costs, such as its own utilities or increases over a base year.</td></tr>
<tr><td>Single net (N)</td><td>Property taxes</td></tr>
<tr><td>Double net (NN)</td><td>Property taxes and insurance</td></tr>
<tr><td>Triple net (NNN)</td><td>Property taxes, insurance and common-area maintenance</td></tr>
<tr><td>Absolute NNN</td><td>All of the above plus roof, structure and major repairs</td></tr>
</tbody></table>
<p>These labels are used loosely. The lease language, not the label, decides who pays for what. In metro Phoenix, as in most U.S. markets, industrial and retail space is commonly quoted on a NNN basis and multi-tenant office is often quoted full service. Check whether a rate is per square foot per month or per year, because industrial rents here are often quoted monthly.</p>

<h2>The total cost formula</h2>
${formula("Annual occupancy cost", "(Base rent + NNN charges) × Square feet")}

<h2>Example: comparing a NNN and a gross quote</h2>
<p>A tenant compares two hypothetical 10,000-square-foot industrial spaces in Chandler. Space A is quoted at ${money2(nnn.base / 12)} per square foot per month NNN, with estimated NNN charges of ${money2(nnn.charges)} per square foot per year. Space B is quoted at ${money2(nnn.gross)} per square foot per year gross.</p>
${steps([
  ["Space A base rent", `${money2(nnn.base / 12)}/sf/month × 12 = ${money2(nnn.base)}/sf/year`],
  ["Space A NNN charges", `+${money2(nnn.charges)}/sf/year`],
  ["Space A all-in rate", `${money2(nnn.base + nnn.charges)}/sf/year`, "sub"],
  ["Space A annual cost", `${money2(nnn.base + nnn.charges)} × ${nnn.sf.toLocaleString("en-US")} sf = <strong>${money(nnn.annual)}</strong>`, "total"],
  ["Space B annual cost (gross)", `${money2(nnn.gross)} × ${nnn.sf.toLocaleString("en-US")} sf = <strong>${money(nnn.grossAnnual)}</strong>`, "total"]
])}
<p>Space A's monthly rate looks cheaper, but once NNN charges are added it costs about ${money(nnn.annual - nnn.grossAnnual)} more per year than Space B. Before deciding, also check what Space B's gross rent leaves out (often utilities and janitorial) and how each lease handles future increases.</p>

${nnnCalc}

<h2>How CAM reconciliation works</h2>
<p>The landlord estimates the year's taxes, insurance and common-area costs and bills them monthly with rent. After year end, it compares the estimate to actual costs and sends a bill or a credit for the difference. Ask for:</p>
<ul>
<li>The last two or three years of actual NNN charges</li>
<li>A cap on increases in controllable costs (landscaping, management, repairs)</li>
<li>Exclusions for capital improvements, the landlord's financing and leasing costs</li>
<li>A right to audit the landlord's records</li>
</ul>

<h2>Why landlords and investors like NNN leases</h2>
<p>Because tenants absorb rising taxes, insurance and operating costs, the owner's <a href="../net-operating-income/">net operating income</a> is more predictable. That stability is one reason NNN-leased buildings with strong tenants often trade at lower <a href="../cap-rate/">cap rates</a>.</p>`,
    faqs: [
      { q: "What does NNN mean in commercial real estate?", a: "NNN stands for triple net. The tenant pays base rent plus its share of three property costs: real estate taxes, insurance and common-area maintenance." },
      { q: "Is a NNN lease better than a gross lease?", a: "Neither is always better. A NNN lease often has lower base rent but passes cost increases to the tenant. A gross lease is more predictable for the tenant but builds the landlord's costs and risk into the rent. Compare total occupancy cost over the full term." },
      { q: "Who pays for the roof in a NNN lease?", a: "It depends on the lease. In many NNN leases the landlord keeps responsibility for the roof and structure. In an absolute NNN lease the tenant pays for them too. Read the repair and maintenance sections carefully." },
      { q: "Can NNN charges go up?", a: "Yes. They are based on actual costs, so higher taxes, insurance or maintenance raise them. A cap on controllable expenses can limit some increases." }
    ]
  },
  {
    slug: "1031-exchange",
    short: "1031 exchange",
    tag: "Rules, timeline calculator",
    title: "1031 Exchange Rules, Deadlines and Examples for Commercial Property",
    h1: "1031 exchanges: the rules, the deadlines and how boot works",
    description: "How a 1031 like-kind exchange defers capital gains tax on commercial real estate: the 45-day and 180-day deadlines, identification rules, boot, worked examples and a deadline calculator. From Solutions Commercial Team at eXp Realty.",
    lede: "A 1031 exchange lets you sell investment real estate and buy more without paying tax on the gain now, if you follow strict rules and deadlines.",
    answer: "A 1031 exchange lets you defer capital gains tax when you sell real property held for business or investment and reinvest in other like-kind real property. You must identify replacement property within 45 days of the sale and close within 180 days, or by your tax return due date if earlier, and a qualified intermediary should hold the sale proceeds.",
    takeaways: [
      "Only real property held for business or investment qualifies, not property held mainly for resale.",
      "Identify replacement property in writing within 45 days. Close within 180 days or by your tax return due date (with extensions), whichever comes first.",
      "Don't touch the sale proceeds. A qualified intermediary holds them until you buy.",
      "Cash or debt reduction you don't reinvest is 'boot' and can be taxed."
    ],
    body: () => `
<h2>The basic rules</h2>
<ul>
<li><strong>What qualifies.</strong> For exchanges after 2017, only real property held for use in a business or for investment qualifies. Most U.S. investment real estate is like-kind to other U.S. investment real estate, so you can sell a warehouse and buy a retail center or land. Your home, property held mainly for resale and property outside the U.S. don't qualify against U.S. property.</li>
<li><strong>45-day identification.</strong> Within 45 days after you transfer the property you sell, identify the replacement property in a signed, written notice to a party to the exchange, such as your qualified intermediary.</li>
<li><strong>180-day exchange period.</strong> Receive the replacement property within 180 days after the sale or by the due date of your tax return for that year, including extensions, whichever is earlier. The deadlines don't extend for weekends or holidays.</li>
<li><strong>Qualified intermediary.</strong> If you receive the sale proceeds, even briefly, the exchange can fail. A qualified intermediary holds the money and buys the replacement property for you.</li>
<li><strong>Same taxpayer.</strong> The entity that sells must generally be the entity that buys.</li>
</ul>

<h2>How many properties can you identify?</h2>
${steps([["Three-property rule", "Any three properties, regardless of value"], ["200% rule", "Any number of properties if their total value is no more than 200% of the property you sold"], ["95% exception", "More than that only if you actually buy at least 95% of the total value identified"]])}

<h2>Deadline calculator</h2>
${xchCalc}

<h2>Example: a full deferral</h2>
<p>An investor sells a hypothetical Tempe flex building. Figures are simplified to show the mechanics.</p>
${steps([
  ["Sale price", money(x.sale)], ["Selling costs", "−" + money(x.costs)], ["Adjusted basis (original cost plus improvements, minus depreciation)", "−" + money(x.basis)],
  ["Gain on the sale", money(x.gain), "sub"],
  ["Loan paid off at closing", money(x.debt)], ["Cash held by the qualified intermediary", money(x.equity), "sub"]
])}
<p>The investor buys a ${money(x.buyA)} replacement property, puts in all ${money(x.equity)} of exchange cash and takes a ${money(x.buyA - x.equity)} loan. Both rules of thumb for full deferral are met: the replacement costs at least as much as the net sale price (${money(x.sale - x.costs)}), and all the cash is reinvested.</p>
${steps([["Boot received", "$0"], ["Gain recognized now", "$0"], ["Gain deferred", `<strong>${money(x.gain)}</strong>`, "total"]])}
<p>The deferred gain carries into the new property by lowering its tax basis, so it can be taxed later if the investor sells without another exchange.</p>

<h2>Example: when boot is taxed</h2>
<p>Instead, the investor buys a ${money(x.buyB)} property, reinvests ${money(x.equityB)} and keeps ${money(x.equity - x.equityB)} in cash. The new loan is ${money(x.buyB - x.equityB)}, the same as the old loan, so there is no debt-reduction boot.</p>
${steps([["Cash boot kept", money(x.equity - x.equityB)], ["Gain recognized now (the smaller of boot and total gain)", `<strong>${money(Math.min(x.equity - x.equityB, x.gain))}</strong>`, "total"], ["Gain still deferred", money(x.gain - Math.min(x.equity - x.equityB, x.gain))]])}
<p>Taking on less debt than you paid off also creates boot unless you add cash to make up the difference. Depreciation recapture and state taxes can apply to recognized gain, so work through the numbers with your tax advisor.</p>

<h2>Common 1031 mistakes</h2>
<ul>
<li><strong>Taking the proceeds.</strong> Line up a qualified intermediary before the sale closes.</li>
<li><strong>Missing day 45.</strong> Start looking for replacement property before you list, and identify backups.</li>
<li><strong>Forgetting the tax return deadline.</strong> If you sell late in the year, file an extension so the 180-day period isn't cut short.</li>
<li><strong>Trading down by accident.</strong> Buying for less than the net sale price, or with a smaller loan and no added cash, creates taxable boot.</li>
<li><strong>Related-party deals.</strong> Exchanges with family members or related entities have extra holding rules.</li>
</ul>
<p class="ex-note">This guide explains the general federal rules. It is not tax or legal advice. 1031 exchanges are technical, so work with a qualified intermediary and a tax professional before you sell.</p>`,
    faqs: [
      { q: "What are the 1031 exchange deadlines?", a: "You must identify replacement property in writing within 45 days after selling your property, and receive it within 180 days after the sale or by your tax return due date including extensions, whichever is earlier." },
      { q: "Can I exchange an industrial building for a retail building?", a: "Generally yes. Real property held for business or investment in the U.S. is usually like-kind to other U.S. real property held for business or investment, even if the property types differ." },
      { q: "What is boot in a 1031 exchange?", a: "Boot is cash or other value you receive that isn't like-kind property, including a reduction in debt you don't offset with new debt or added cash. Boot can be taxed up to the amount of your gain." },
      { q: "Do I need a qualified intermediary?", a: "In a typical delayed exchange, yes. If you receive the sale proceeds yourself, the exchange can fail. A qualified intermediary holds the funds and completes the purchase for you." }
    ]
  }
];

// ---------- page builders ----------
export function buildEducation(h) {
  const { layout, write, u, abs, esc, crumbs, crumbLd, faqLd, faqHtml, ctaBand, cfg, BRAND, SITE, telHref } = h;
  const base = [["/", "Home"], ["/education/", "Education"]];

  // Overview
  write("education/index.html", layout({
    title: "Commercial Real Estate Education: Cap Rate, NOI, DSCR, NNN Leases and 1031 Exchanges",
    description: `Plain-English commercial real estate guides with formulas, worked examples and free calculators: cap rate, NOI, cash-on-cash return, DSCR, NNN leases and 1031 exchanges. From ${BRAND}.`,
    canonical: "/education/", current: "/education/",
    schema: [crumbLd(base), { "@type": "CollectionPage", name: "Commercial real estate education", url: abs("/education/"), hasPart: guides.map(g => ({ "@type": "Article", headline: g.title, url: abs(`/education/${g.slug}/`) })) }],
    body: `<section class="page-head"><div class="wrap">${crumbs(base)}<h1>Commercial real estate education</h1><p class="lede">The numbers, leases and tax rules behind commercial real estate deals, explained in plain English with formulas, worked examples and calculators you can use on your own properties.</p></div></section>
<section class="section"><div class="wrap">
<div class="flow" aria-label="How the three numbers connect">
<div class="flow-step"><span class="flow-k">Rent and other income</span><span class="flow-v">− vacancy − operating expenses</span></div>
<div class="flow-arrow" aria-hidden="true"></div>
<a class="flow-step key" href="${u("/education/net-operating-income/")}"><span class="flow-k">Net operating income</span><span class="flow-v">The property's income before any loan</span></a>
<div class="flow-split">
<a class="flow-step" href="${u("/education/cap-rate/")}"><span class="flow-k">÷ price = Cap rate</span><span class="flow-v">Unlevered yield, and the key to value</span></a>
<a class="flow-step" href="${u("/education/cash-on-cash-return/")}"><span class="flow-k">− loan payments ÷ your cash = Cash-on-cash</span><span class="flow-v">What your invested cash earns</span></a>
</div></div>
<div class="ledger" style="margin-top:var(--s5)">${guides.map(g => `<a class="row" href="${u(`/education/${g.slug}/`)}"><span class="city">${esc(g.short)}</span><span>${esc(g.lede)}</span><span class="types">${esc(g.tag)}</span></a>`).join("")}</div>
${note}
</div></section>${ctaBand()}`
  }));

  // Guides
  for (const g of guides) {
    const trail = [...base, [`/education/${g.slug}/`, g.short]];
    const others = guides.filter(x => x !== g);
    write(`education/${g.slug}/index.html`, layout({
      title: g.title, description: g.description, canonical: `/education/${g.slug}/`, current: "/education/", ogType: "article",
      schema: [crumbLd(trail), {
        "@type": "Article", headline: g.title, description: g.description, url: abs(`/education/${g.slug}/`),
        author: { "@type": "Person", name: cfg.agent.name, jobTitle: cfg.agent.title, worksFor: { "@id": SITE + "/#org" } },
        publisher: { "@id": SITE + "/#org" }, educationalLevel: "Beginner", learningResourceType: "Guide",
        about: { "@type": "DefinedTerm", name: g.short, description: g.answer },
        speakable: { "@type": "SpeakableSpecification", cssSelector: [".answer p", ".formula"] }
      }, faqLd(g.faqs)],
      body: `<div class="wrap article"><article class="article-inner">
${crumbs(trail)}
<h1>${esc(g.h1)}</h1>
<p class="byline">By ${esc(cfg.agent.name)}, ${esc(cfg.agent.title)} · ${esc(BRAND)}</p>
<section class="answer"><h2>The short answer</h2><p>${esc(g.answer)}</p></section>
<h2 style="font-size:1.3rem">Key takeaways</h2><ul class="takeaways">${g.takeaways.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
<div class="prose">${g.body()}</div>
${note}
${faqHtml(g.faqs)}
<section class="related-guides"><h2>Keep learning</h2><ul>${others.map(o => `<li><a href="${u(`/education/${o.slug}/`)}">${esc(o.short)}: ${esc(o.lede)}</a></li>`).join("")}</ul></section>
<div class="author"><div class="mono" aria-hidden="true">${esc(cfg.agent.name.split(" ").map(s => s[0]).join(""))}</div><div><p><strong>${esc(cfg.agent.name)}</strong>, ${esc(cfg.agent.title)}, ${esc(BRAND)}</p><p>Want these numbers run on a real property? <a href="${telHref}">${esc(cfg.agent.phone)}</a></p></div></div>
</article></div>${ctaBand()}`
    }));
  }
  return ["/education/", ...guides.map(g => `/education/${g.slug}/`)];
}
