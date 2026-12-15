// Shared rules for the public sales feed: property-type classification and city matching.
// Property use codes (PUC) are Arizona's statewide codes from the Department of Revenue's Property Use Code Manual:
// the first two digits give the general use and the third digit the main subtype.

export const CATEGORIES = [
  { slug: "office", name: "Office", plural: "office buildings" },
  { slug: "industrial", name: "Industrial", plural: "industrial and warehouse properties" },
  { slug: "retail", name: "Retail", plural: "retail, restaurant and auto properties" },
  { slug: "medical", name: "Medical", plural: "medical and healthcare properties" },
  { slug: "multifamily", name: "Multifamily", plural: "apartment buildings (5+ units)" },
  { slug: "land", name: "Land", plural: "commercial, industrial and agricultural land" },
  { slug: "hospitality", name: "Hospitality", plural: "hotels, motels and resorts" },
  { slug: "special-purpose", name: "Special purpose", plural: "special-purpose properties" }
];

const OFFICE = { "151": "Office building", "152": "Office building", "153": "Garden office", "154": "Office with residence", "155": "Office, store and apartment combination", "156": "Office in industrial park", "157": "Office condominium", "158": "Office with aircraft hangar" };
const RETAIL3 = { "111": "Convenience market", "112": "Store building", "113": "Retail strip center", "114": "Supermarket", "115": "Warehouse-type store", "131": "Department store", "132": "Discount store", "171": "Service station", "172": "Service station", "173": "Petroleum bulk plant", "174": "Truck stop", "175": "Car wash", "176": "Quick-lube", "177": "Auto repair", "178": "Truck and equipment repair", "181": "Motorcycle dealer", "182": "Auto dealership", "183": "Car lot", "184": "Truck and equipment dealer", "185": "Vehicle storage lot", "189": "Salvage yard", "201": "Restaurant", "202": "Restaurant with lounge", "203": "Fast food restaurant", "204": "Nightclub", "205": "Bar" };
const RETAIL2 = { "10": "Commercial building", "11": "Retail store", "12": "Store with other uses", "13": "Department store", "14": "Shopping center", "17": "Auto service", "18": "Vehicle sales or storage", "20": "Restaurant or bar" };
const MEDICAL = { "211": "Hospital", "212": "Medical clinic", "213": "Medical clinic", "214": "Medical and dental services", "215": "Doctor's office", "216": "Emergency care center", "217": "Veterinary clinic", "218": "Medical condominium" };
const INDUSTRIAL = { "301": "Multi-use industrial", "302": "Manufacturing", "303": "Special-purpose plant", "304": "Food processing", "305": "Lumber mill", "306": "Co-generation plant", "307": "Mining or processing", "308": "Produce packing", "371": "Warehouse", "372": "Truck terminal", "373": "Self-storage", "374": "Flex office/warehouse", "375": "Warehouse condominium", "376": "Agricultural warehouse", "377": "Cold storage", "378": "Flex with aircraft hangar" };
const SPECIAL = { "19": "Care facility", "22": "Animal boarding, airfield or track", "23": "Cemetery or mortuary", "24": "Golf course", "25": "Theater or entertainment", "26": "Parking facility", "27": "Club or lodge", "29": "Private school" };

// Returns { category, label } for commercial property use codes, or null for anything else (homes, condos, government...).
export function classify(puc) {
  const p = String(puc ?? "").trim();
  if (!/^\d{3,4}$/.test(p)) return null;
  const c = p.padStart(4, "0"), g2 = c.slice(0, 2), g3 = c.slice(0, 3), d3 = c[2], d4 = c[3];
  if (g2 === "00") return d3 === "2" ? { category: "land", label: "Vacant commercial land" } : d3 === "3" ? { category: "land", label: "Vacant industrial land" } : null;
  if (g2 === "03") return { "035": { category: "multifamily", label: "Apartments, 5 to 24 units" }, "036": { category: "multifamily", label: "Apartments, 25 to 99 units" }, "037": { category: "multifamily", label: "Apartments, 100+ units" } }[g3] || null;
  if (g2 === "04") return { category: "hospitality", label: "Hotel" };
  if (g2 === "05") return { category: "hospitality", label: "Motel" };
  if (g2 === "06") return { category: "hospitality", label: "Resort" };
  if (g2 === "15") return { category: "office", label: OFFICE[g3] || "Office building" };
  if (g2 === "16") return { category: "office", label: "Bank or credit union" };
  if (RETAIL2[g2]) return { category: "retail", label: RETAIL3[g3] || RETAIL2[g2] };
  if (g2 === "21") return { category: "medical", label: MEDICAL[g3] || "Medical" };
  if (g2 === "30") return { category: "industrial", label: INDUSTRIAL[g3] || "Industrial" };
  if (g2 === "37") return { category: "industrial", label: INDUSTRIAL[g3] || "Warehouse" };
  if (SPECIAL[g2]) return { category: "special-purpose", label: SPECIAL[g2] };
  if (/^4[1-9]$/.test(g2) && !["3", "4", "5"].includes(d4)) return { category: "land", label: "Agricultural land" }; // skip ag parcels with homes
  return null;
}

// SQL filter for the use codes above, so the county server only returns commercial parcels.
export const PUC_WHERE = "(" + [
  "PUC LIKE '002%'", "PUC LIKE '003%'", "PUC LIKE '035%'", "PUC LIKE '036%'", "PUC LIKE '037%'",
  ...["04", "05", "06", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "29", "30", "37", "41", "42", "43", "44", "45", "46", "47", "48", "49"].map(g => `PUC LIKE '${g}%'`)
].join(" OR ") + ")";

export const median = arr => {
  const a = arr.filter(n => Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

export const azToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }); // YYYY-MM-DD
export const addDays = (ymd, n) => { const d = new Date(ymd + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
