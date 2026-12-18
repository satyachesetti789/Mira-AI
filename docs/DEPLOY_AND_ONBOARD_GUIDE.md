# Mira Health AI (India Edition) — Make It Live in 15 Minutes

This project is a **100% India-ready, multi-tenant AI receptionist & outbound recall platform** (`+91` · `₹ INR` · `IST` · `TRAI 9 AM–9 PM` · `DPDP Act 2023`).

**You deploy it once**, and plug in **10, 50, or 500+ Indian clinics** in ~10 minutes each — zero extra servers.

---

## Step 0 — What's Already Inside (Verified)

| Route | Purpose |
|---|---|
| `/` | Marketing landing page (India `₹ INR` pricing + real demo request form) |
| `/app` | Your **Agency Command Center** (all clinics, MRR, **Go live now** `.env` generator) |
| `/app/:slug` | Single clinic workspace (Overview, Campaigns, Live Calls, ROI, Agent Brain, **Plug-In Hub**) |
| `/portal/:slug?token=...` | **White-label Client Portal** (each clinic sees ONLY their own calls/bookings/CSV) |
| `/onboard` | **Self-serve onboarding link** (send to new clinics to auto-create their workspace) |
| `/widget.js` | 1-line floating **"Call Me Now"** website widget (WordPress, Wix, Webflow, Shopify, HTML) |
| `/widget-preview/:slug` | Live test clinic website running `/widget.js` |

Pre-seeded Indian demo clinics: **Smile Studio Dental (Hyderabad)**, **Aura Skin & Derm (Bengaluru)**, **Prana Dental & Implants (Mumbai)**.

---

## Step 1 — Get a Bolna AI Account & API Key (3 Minutes)

**Bolna AI** is the fastest & best voice AI stack for India:
- Native Indian English, Hindi, Hinglish, Telugu, Tamil, Kannada, Marathi, Gujarati, Bengali, Malayalam (with **Sarvam** voices + **Deepgram**).
- **Day-1 bonus:** Bolna includes a **built-in `+91` outbound number pool** — you can call your own Indian mobile **today** without buying Exotel/Plivo first! (Attach a dedicated Plivo/Exotel `+91` number once you sign a paying clinic.)

1. Sign up at **[https://platform.bolna.ai](https://platform.bolna.ai)**.
2. Go to **Developers → API Keys** and create a key (`bn-...`). Keep it handy.
3. Add a small test credit (~₹500–₹1,000 is enough for ~80–150 test calls).

---

## Step 2 — Push This Project to GitHub (2 Minutes)

Download the workspace folder (or extract `mira-india-deploy.zip`), open a terminal inside it, and run:

```bash
git init
git add .
git commit -m "Initial Mira India multi-tenant release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/mira-health-ai.git
git push -u origin main
```

*(Make the repo **Private**. `.gitignore` already excludes `.env`, `node_modules/`, `dist/`, and local `data/*.db`.)*

---

## Step 3 — Host It Live Once (5 Minutes)

Pick **one** host below (all 3 configs are already in this repo).

> **Important:** Do **not** use Render's free tier for production — it sleeps after 15 minutes of inactivity and wipes SQLite on restart. Use a persistent disk (~₹450–₹600/mo covers your first **50–100 clinics**!).

### Option A: Railway (Fastest — ~₹450/mo)
1. Go to **[https://railway.com](https://railway.com)** → **New Project → Deploy from GitHub repo** → pick `mira-health-ai`.
2. In your service, click **Settings → Networking → Generate Domain** (gives you `https://your-app.up.railway.app` — you can also link `app.yourclinicai.in`).
3. Click **Volumes → Add Volume** → Mount path: **`/app/data`** (keeps all clinics & calls permanent).
4. Click **Variables → Raw Editor** and paste:
   ```env
   PORT=3000
   NODE_ENV=production
   TZ=Asia/Kolkata
   DB_PATH=/app/data/mira.db
   PUBLIC_BASE_URL=https://YOUR-DOMAIN-HERE
   ADMIN_PASSWORD=PickAStrongPassword123!
   SESSION_SECRET=<paste 32-char random string>
   ENCRYPTION_KEY=<paste another 32-char random string>
   BOLNA_API_KEY=bn-your-key-from-step-1
   BOLNA_TELEPHONY_PROVIDER=plivo
   ```
   *(Tip: Generate ready-to-paste random secrets using the **Go live now (15 min)** button inside `/app`, or run `npm run setup` locally.)*
5. Click **Deploy**. Open `https://YOUR-DOMAIN-HERE/api/health` → you should see `{"ok":true}`.

### Option B: Render (~₹600/mo, Singapore region)
1. Go to **[https://render.com](https://render.com)** → **New → Blueprint** → pick `mira-health-ai`.
2. `render.yaml` automatically configures the Docker container + 5 GB persistent disk at `/app/data` in Singapore + auto-generates `SESSION_SECRET` & `ENCRYPTION_KEY`.
3. Fill in `ADMIN_PASSWORD`, `PUBLIC_BASE_URL`, and `BOLNA_API_KEY` → click **Apply**.

### Option C: Mumbai VPS (Lowest latency in India — ~₹450/mo)
Works on **Hostinger KVM1**, **DigitalOcean Bangalore**, or **AWS Lightsail Mumbai**:
1. Point DNS `A` record: `app.yourclinicai.in → YOUR_VPS_IP`.
2. SSH in, install Docker, clone your repo, and run:
   ```bash
   cp .env.example .env && nano .env           # paste your values + BOLNA_API_KEY
   cp Caddyfile.example Caddyfile && nano Caddyfile   # set app.yourclinicai.in
   # uncomment the caddy service & volumes inside docker-compose.yml
   docker compose up -d --build
   ```
3. Caddy issues a free Let's Encrypt HTTPS certificate automatically.
4. If using a firewall (`ufw`), allow Bolna webhook IPs: `13.203.39.153`, `13.126.9.249`, `13.202.133.53`.

---

## Step 4 — Make Your First Real +91 AI Call (3 Minutes)

1. Open `https://YOUR-DOMAIN-HERE/app` and sign in with `ADMIN_PASSWORD`.
2. Open **Smile Studio Dental** (or click **+ Plug in new client** for a real clinic).
3. Go to **Plug-In Hub → Section 1 (Live Voice AI)**:
   - Select **Bolna AI**.
   - Keep **Agency master key (.env)** selected (green dot = `BOLNA_API_KEY` detected!).
   - **Leave the Phone Number field blank** for your first test (Bolna calls from its built-in `+91` pool).
   - Click **Save telephony config**.
   - Click **1-Click Sync Agent to Bolna (Sarvam + Deepgram)** — this creates the agent, sets the webhook URL, and fills in the **Bolna Agent ID** automatically! *(Alternatively, create an agent in Bolna's dashboard using **Auto Build**, paste its Agent ID here, paste our webhook URL into Bolna's **Extractions** tab, and turn **Call Summary ON**.)*
4. Switch the toggle at the top right from **Sandbox → LIVE** and click **Save**.
5. Click **Make test call** (top right) → enter **your own 10-digit Indian mobile number** → click **Dial now**.
6. Your phone rings! After hanging up, wait 5–10 seconds for Bolna's `completed` webhook — the transcript, AI summary, recording, and booked appointment appear live in Mira.

---

## Step 5 — Plug Into Your Paying Client (10-Minute Repeat SOP)

1. **Create their workspace:** Send them `https://YOUR-DOMAIN-HERE/onboard` (they enter doctors, hours, services, city, languages).
2. **Give them a dedicated `+91` number (for inbound + caller ID):**
   - Connect **Plivo** or **Exotel** inside Bolna (KYC takes ~2–5 business days in India; ~₹150–₹400/mo per number).
   - Paste their `+91` number in **Plug-In Hub → Section 1** and save.
   - In Bolna's **Extractions** tab, paste `https://YOUR-DOMAIN-HERE/api/webhooks/bolna/CLINIC_SLUG` (or the single master URL `https://YOUR-DOMAIN-HERE/api/webhooks/bolna/inbound`).
3. **Connect whichever tool the clinic uses (Plug-In Hub):**
   - **Google Sheets / Excel (80% of Indian clinics):** Download **Google Sheets Script (.gs)** → paste into *Extensions → Apps Script* → reload → click **Mira Recall → Sync pending rows**.
   - **Website widget:** Paste `<script src="https://YOUR-DOMAIN-HERE/widget.js" data-client="CLINIC_SLUG" async></script>` before `</body>`.
   - **Practo / Justdial / Meta Lead Ads / n8n / Zapier / Make:** `POST https://YOUR-DOMAIN-HERE/api/ingest/CLINIC_SLUG/leads` with `X-Mira-Key`. Set `"autoCall": true` for instant 10-second speed-to-lead!
   - **WhatsApp / SMS confirmations:** Set **MSG91** (`MSG91_AUTH_KEY` + DLT `MSG91_TEMPLATE_ID` in `.env`) OR paste an **Interakt / Wati / AiSensy** webhook URL in Section 5.
4. **Forward their missed calls (clinic keeps their existing number!):**
   - **Airtel / Vi / BSNL:** Dial `**61*<10-digit-DID>#` (unanswered) or `**21*<10-digit-DID>#` (all calls). Cancel: `##002#`.
   - **Jio:** Dial `*403*<10-digit-DID>` (unanswered) or `*401*<10-digit-DID>` (all calls). Cancel: `*404` / `*402`.
5. **Hand over their portal:** Click **Copy client portal link** and WhatsApp it to the clinic owner.

---

## India Compliance & Pricing Cheat Sheet

- **TRAI calling window:** Only dial between **9:00 AM and 9:00 PM IST** (already enforced by Mira in Live mode).
- **TRAI DLT:** Required for official SMS headers/templates (via MSG91) and recommended for high-volume Exotel/Plivo commercial calling under the clinic's entity.
- **NDNC / Opt-out:** Mira auto-adds anyone who declines to that clinic's DNC table and skips them before dialing.
- **DPDP Act 2023:** Only upload patients who gave consent (existing clinic patients / web form leads); AI self-disclosure in the first 10 seconds is built into every compiled prompt.
- **Typical agency numbers:** ~₹450–₹600/mo fixed hosting + ~₹150–₹400/mo per clinic number + ~₹7–₹12 per 90s call → charge **₹9,999–₹19,999/mo + GST** per clinic (**70–85% gross margin**).
