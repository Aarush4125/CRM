# GraphCRM — 100% Local Setup
**No Firebase. No cloud. Everything runs on your laptop.**

Data is stored in SQLite (`data/crm.sqlite`), served by a local Express API,
and the React frontend connects via `localhost`. Take it anywhere offline.

---

## Architecture

```
Your Laptop
├── server/           ← Express + SQLite API on :3001
│   ├── index.js      ← Entry point
│   ├── db.js         ← SQLite schema & init
│   ├── routes.js     ← All REST endpoints
│   ├── automation.js ← Rule engine + lead scoring
│   └── websocket.js  ← Real-time push to browser
├── src/              ← React frontend on :3000
│   ├── services/api.ts   ← Replaces all Firebase calls
│   └── hooks/useCRMData.ts ← Real-time data hook
└── data/
    └── crm.sqlite    ← Your CRM database (auto-created)
```

---

## Setup (One Time)

### 1. Install Node.js
Download from **https://nodejs.org** → choose the LTS version → install.

Verify: open a terminal and run `node --version` (should show v18 or higher)

### 2. Extract the zip
Unzip `graphcrm-local.zip` anywhere on your laptop, e.g. `~/graphcrm`

### 3. Configure (optional)
```bash
cp .env.example .env
```
Edit `.env` to change your login password or add a Gemini API key.

Defaults work out of the box:
- Username: `admin`
- Password: `crm2024`

### 4. Install dependencies
```bash
cd graphcrm
npm install
```
This installs everything — React, Express, SQLite, etc.

---

## Running the App

```bash
npm run dev
```

This starts **both** the API server and the frontend simultaneously:
- 🌐 Open your browser at **http://localhost:3000**
- 🔌 API running at **http://localhost:3001**
- 💾 Database auto-created at `data/crm.sqlite`

Sign in with `admin` / `crm2024` (or your custom credentials from `.env`).

Click **"Generate Test Data"** on first launch to populate sample leads.

---

## Stopping the App

Press `Ctrl + C` in the terminal.

---

## Your Data

All CRM data is stored in `data/crm.sqlite` — a single file on your machine.

**To back up:** copy `data/crm.sqlite` anywhere.  
**To reset:** delete `data/crm.sqlite` and restart.  
**To move to another machine:** copy the entire folder.

---

## Changing Your Password

Edit `.env`:
```
VITE_USERNAME=yourname
VITE_PASSWORD=yournewpassword
```
Then restart (`Ctrl+C` → `npm run dev`).

---

## Enabling AI Insights (Optional)

1. Go to **https://aistudio.google.com** → Get API Key (free)
2. Add to `.env`:
   ```
   VITE_GEMINI_API_KEY=your_key_here
   ```
3. Restart the app
4. Click **"Run Graph Analysis"** in the Intelligence tab

Without the key, the Intelligence tab shows useful mock insights.

---

## Troubleshooting

**"Port 3000 already in use"** → Change in `vite.config.ts`: `port: 3001`

**"Port 3001 already in use"** → Change in `.env`: `API_PORT=3002`

**"Cannot find module 'better-sqlite3'"** → Run `npm install` again; the native module needs to compile.

**npm install fails on Windows** → Install the Windows Build Tools:
```
npm install --global windows-build-tools
```
Then run `npm install` again.

**App loads but shows no data** → Make sure both processes started (you should see `API` and `UI` prefixes in the terminal). Click "Generate Test Data".

---

## What's In the App

| Feature | Details |
|---|---|
| Leads tab | Full table with search, filter by status, add/delete leads |
| Lead detail | Slide-in drawer with activities, tasks, notes, inline editing |
| Pipeline | Kanban board — drag deals between stages |
| Activities | Global activity timeline |
| Automation | Create/edit/toggle/delete rules that fire on CRM events |
| Intelligence | AI graph analysis (needs Gemini key) + score chart |
| Notifications | Real-time bell — automations push notifications instantly |

### Automation triggers available
- Lead Created
- Lead Score Changed (with conditions like `score >= 70`)
- Activity Logged (with conditions like `type == demo`)
- Deal Stage Changed

### Automation actions available
- Create follow-up task (with type and due days)
- Queue email (stored locally in `email_queue` table)
- Assign sales rep
- Move deal to pipeline stage
- Update lead status

