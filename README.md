# Solutions Commercial Team website

A fast static website for Solutions Commercial Team (brokered by eXp Realty) with a blog that writes and publishes a new local market insight every morning.

## What's included

- **Home page** with a map of the eight markets on the Valley's one-mile road grid
- **Eight market pages**: Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Queen Creek and San Tan Valley, each with corridors, FAQs and that city's latest posts
- **Blog** ("Insights") with pagination, related posts and RSS
- **About** and **Contact** pages
- **Search and AI-answer optimization**: per-page titles and descriptions, RealEstateAgent / LocalBusiness / BlogPosting / FAQPage / Breadcrumb schema, a "short answer" and key takeaways on every post, `sitemap.xml`, `robots.txt` that welcomes AI search crawlers, and `llms.txt`
- **Daily writer** (`scripts/generate-post.mjs`) plus a GitHub Action that runs it at 6:23 AM Arizona time, saves the post and redeploys the site

## How the daily writer works

1. It picks today's market by rotating through the eight cities. The property type (industrial, office, retail and so on) also rotates, based on each city's focus.
2. It reads the news feeds in `data/feeds.json` (Google News searches for Phoenix and East Valley CRE, AZ Big Media, Bisnow, REBusinessOnline, Connect CRE, CommercialCafe) and scores each story for relevance to today's city and property type.
3. It sends only the **headline and short summary** to the AI and asks for **original** analysis of what the news means locally. The rules forbid copying, invented statistics and made-up local facts.
4. It checks the result: required fields, length, and a copy guard that rejects any post containing a 12-word run from the source summary. It retries up to 3 times.
5. It saves the post with a link back to the original story and records the story so it is never reused.
6. If no story fits that day, it writes an evergreen local guide instead.

> **Why "original analysis" and not a rewrite of the article?** Rewording someone else's article is still copying it. Search engines also demote spun content. Every post is new commentary that cites its source, which protects you legally and ranks better.

## Setup

Already done: the code is in the `brentconley/sre-commercial` GitHub repository, GitHub Pages is on, and the site is live at https://www.solutionscommercial.com (GoDaddy DNS points the domain at GitHub Pages).

### 1. Add an AI key (starts the daily posts)
Until a key is added, the daily run still redeploys the site but skips writing a post.
1. Create an Anthropic API key at console.anthropic.com (add a payment method, then **API Keys → Create key**). A post costs a few cents in API usage, but check current pricing.
2. In GitHub open **Settings → Secrets and variables → Actions → New repository secret**, name it `ANTHROPIC_API_KEY`, and paste the key.
3. (Optional) To use OpenAI instead, add a secret `OPENAI_API_KEY` and a **variable** `AI_PROVIDER` = `openai`.

### 2. Connect your GoDaddy domain
1. In `site.config.json` set `siteUrl` to `https://www.yourdomain.com` and `customDomain` to `www.yourdomain.com`.
2. In GitHub go to **Settings → Pages → Custom domain**, enter `www.yourdomain.com`, save, and tick **Enforce HTTPS** once it's offered.
3. In GoDaddy go to **My Products → your domain → DNS** and set:

| Type  | Name | Value |
|-------|------|-------|
| A     | @    | 185.199.108.153 |
| A     | @    | 185.199.109.153 |
| A     | @    | 185.199.110.153 |
| A     | @    | 185.199.111.153 |
| CNAME | www  | brentconley.github.io |

Delete any existing **A record for @** or **CNAME for www** that points to GoDaddy's parking page or website builder. DNS changes can take a few hours to take effect.

### 3. Fill in the rest of `site.config.json`
- `agent.email`: add it to show email on the site
- `formEndpoint`: to make the contact form send emails or create leads, paste a form endpoint here. A Formspree form or a Zapier "Catch Hook" URL works, and Zapier can drop leads straight into Follow Up Boss. Until you set one, the form asks visitors to call.
- `social`: LinkedIn / Facebook / Instagram URLs

## Everyday use

- **Write about a specific city now:** Actions → Run workflow → type a city slug (`phoenix`, `scottsdale`, `tempe`, `mesa`, `chandler`, `gilbert`, `queen-creek`, `san-tan-valley`).
- **Edit or delete a post:** each post is a file in `content/posts/`. Edit the text and commit; the site rebuilds automatically. Add `"draft": true` to hide one.
- **Add or remove news sources:** edit `data/feeds.json`.
- **Change city details or keywords:** edit `data/cities.json`. The writer uses these facts, so keep them accurate.
- **Test locally:** `npm install`, then `AI_PROVIDER=mock npm run post` (no key needed) and `npm run preview`.

## Compliance notes

- Arizona rule A.A.C. R4-28-502(E) requires the employing broker's name to appear in a clear and prominent manner in all advertising. ADRE guidance says team ads should show the broker's name consistent in size with the team name. The header, footer, social image and schema show **Solutions Commercial Team at eXp Realty** at equal size. Have your eXp designated broker sign off before launch.
- Every post carries the brokerage, an author line, a source link and a not-advice disclaimer in the footer.
- Skim posts now and then. The AI is told not to invent numbers, but you are still the publisher.
