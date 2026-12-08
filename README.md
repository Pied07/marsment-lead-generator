# MARSMENT LEAD GENERATOR

**AI-powered Client Acquisition & Lead Intelligence System**
*Web • Development • Marketing*

---

## What This Does

MARSMENT LEAD GENERATOR is a 100% free internal business development tool for MarsMent that:

1. **Discovers** businesses from the free OpenStreetMap Overpass API and public Google, Bing, and other search result pages
2. **Audits** their websites for SSL, mobile responsiveness, enquiry forms, SEO, load time
3. **Scores** each lead out of 100 using the MarsMent qualification rubric
4. **Generates** personalized sales pitches (via local Ollama AI or intelligent heuristics)
5. **Manages** approvals, outreach tracking, and CRM deal stages
6. **Sends** email notifications via Gmail App Password (zero external cost)

---

## 100-Point Lead Scoring Rubric

| Criterion | Points |
|-----------|--------|
| No website | +25 |
| Outdated website | +20 |
| No enquiry form | +15 |
| Poor mobile experience | +15 |
| Weak SEO fundamentals | +10 |
| Active business | +10 |
| Contact details available | +5 |

**Hot leads (80–100):** Prioritize personal outreach  
**Warm leads (50–79):** Investigate needs before contacting  
**Cold leads (0–49):** Keep in database for later

---

## Tech Stack (100% Free)

| Component | Technology | Cost |
|-----------|------------|------|
| Dashboard | Next.js 16 | Free |
| Business Discovery | OpenStreetMap Overpass + public search page scraping | Free; shared API limits and local map coverage apply |
| Website Auditing | Node.js fetch + cheerio | Free |
| AI Pitch Generation | Ollama (local LLMs) + heuristics | Free |
| Data Storage | Local JSON (`DATA_DIR`) | Free |
| Email | Nodemailer + Gmail App Password | Free |
| Automation | n8n self-hosted | Free software |
| Hosting | Vercel / Self-hosted | Free tier |

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your details:

```bash
copy .env.example .env.local
```

Then edit `.env.local`:


```env
# Your MarsMent links (optional — enhances pitch footers)
NEXT_PUBLIC_MARSMENT_WEBSITE=https://marsment.com
NEXT_PUBLIC_MARSMENT_BOOKING_LINK=https://cal.com/marsment
NEXT_PUBLIC_MARSMENT_WHATSAPP_LINK=https://wa.me/91XXXXXXXXXX

# Gmail App Password (enable 2FA → Google Account → App Passwords)
SMTP_USER=your-email@gmail.com
SMTP_APP_PASSWORD=xxxx xxxx xxxx xxxx
NOTIFICATION_EMAIL=your-email@gmail.com

# Optional: Local Ollama AI (ollama.ai)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

> **Important:** Use a Gmail **App Password**, not your Gmail login password.  
> Go to: Google Account → Security → 2-Step Verification → App Passwords

### 3. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Dashboard Sections

| Section | Function |
|---------|----------|
| **Overview** | Total leads, qualified count, conversions, pipeline value |
| **Lead Finder** | Scrape public search results by city & category |
| **AI Website Auditor** | Inspect any website URL for technical & conversion issues |
| **Qualified Leads** | View all scored leads filterable by Hot / Warm / Cold |
| **AI Sales Assistant** | Generate & edit personalized outreach messages |
| **Outreach Manager** | Manual approval queue, send tracking, reply logging |
| **CRM Pipeline** | Kanban stages: New → Qualified → Contacted → Converted |
| **Analytics** | Conversion rates, pipeline revenue, category & city charts |

---

## Daily Automation with n8n (Optional)

Import `n8n/marsment-daily-workflow.json` into your self-hosted n8n instance.

The workflow:
1. Triggers daily at **9:00 AM**
2. Calls `/api/discover` to find new businesses in Durgapur
3. Automatically audits websites, scores leads, generates pitches
4. Sends an email notification to your `NOTIFICATION_EMAIL`

### n8n Setup:
1. Download n8n: `npx n8n`
2. Open `http://localhost:5678`
3. Import `n8n/marsment-daily-workflow.json`
4. Activate the workflow

---

## Optional: Local AI with Ollama

For AI-generated personalized pitches (instead of heuristics):

```bash
# Install Ollama from https://ollama.ai
ollama pull llama3.2
ollama serve
```

If Ollama is offline, the system automatically falls back to the built-in intelligent heuristic pitch generator — no data is sent to any external AI API.

---

## Compliance & Ethics

- Only public search results and business website content are collected
- Never sends outreach without your manual approval
- Every email includes an opt-out link (`/api/outreach/opt-out`)
- Respects Indian IT Act, TRAI regulations, and anti-spam best practices
- Contact details must be publicly listed — never invented

---

## Data Storage

The app stores leads, outreach, settings, and shared search cache in a **private Vercel Blob store** when `BLOB_READ_WRITE_TOKEN` is configured. Create a private Blob store in the Vercel project’s Storage tab; Vercel connects the deployment automatically. For local development, copy the store token into `.env.local` as `BLOB_READ_WRITE_TOKEN`, or use `vercel env pull`. Private storage keeps lead contact data off public URLs. When Blob is not configured, local development stores JSON files in `./data`; this local fallback is not persistent on serverless deployments.

---

## Project Structure

```
marsment-lead-generator/
├── app/
│   ├── api/
│   │   ├── leads/route.ts        # CRUD for leads
│   │   ├── discover/route.ts     # OSM discovery + audit + score + pitch
│   │   ├── audit/route.ts        # Website audit API
│   │   ├── pitch/route.ts        # AI pitch generation
│   │   ├── outreach/route.ts     # Outreach management + email send
│   │   ├── outreach/opt-out/     # Compliance opt-out endpoint
│   │   └── config/route.ts       # System integration status
│   ├── layout.tsx
│   ├── page.tsx                  # Main dashboard
│   └── globals.css
├── components/
│   ├── Sidebar.tsx
│   ├── OverviewSection.tsx
│   ├── LeadFinderSection.tsx
│   ├── AuditorSection.tsx
│   ├── QualifiedLeadsSection.tsx
│   ├── SalesAssistantSection.tsx
│   ├── OutreachSection.tsx
│   ├── CRMSection.tsx
│   └── AnalyticsSection.tsx
├── lib/
│   ├── types.ts                  # TypeScript interfaces
│   ├── env.ts                    # .env variable helpers
│   ├── discovery.ts              # OpenStreetMap and public search-result discovery
│   ├── overpass-discovery.ts     # Free location-scoped OpenStreetMap discovery
│   ├── auditor.ts                # Website auditor & lead scorer
│   ├── ai-pitch.ts               # Ollama AI + heuristic pitch generator
│   ├── mailer.ts                 # Email notifications (nodemailer)
│   └── storage.ts                # Local JSON storage
├── data/                         # Auto-created: leads.json, outreach.json
├── n8n/
│   └── marsment-daily-workflow.json  # Import into self-hosted n8n
├── public/
│   └── marsment-logo.png
├── .env.local                    # Your secrets (not committed)
└── .env.example                  # Template with all variables documented
```

---

*Built exclusively for MarsMent — Web • Development • Marketing*
#
