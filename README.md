# ⚡ AlertFatigue

**Intelligent Alert Triage & Suppression for Splunk**

AlertFatigue is a security operations tool that analyzes Splunk notable events, classifies alert patterns using Splunk's hosted **Foundation-Sec-1.1-8b** AI model, and generates SPL suppression rules to reduce false positive alert volume by up to 92%.

> Built for the **Splunk Agentic Ops Hackathon 2026** | Created June 2026

![Dashboard Screenshot](docs/dashboard.png)

---

## 🏗️ Architecture

AlertFatigue integrates directly with the Splunk Cloud Platform and uses Splunk's native AI capabilities at runtime for alert classification.

![Architecture Diagram](docs/architecture.png)

### Data Flow

```
React Dashboard ──REST API──▶ Express API Server ──SPL Queries──▶ Splunk REST API
                                      │                              (search jobs,
                                      │                               saved searches)
                                      │
                                      ├──| ai classify──▶ Splunk AI Toolkit
                                      │                    Foundation-Sec-1.1-8b
                                      │                    (hosted model, | ai command)
                                      │
                                      └──MCP Protocol──▶ Splunk MCP Server
                                                         (run_splunk_query,
                                                          generate_spl)
```

### How Splunk AI Is Used at Runtime

| Step | Splunk AI Capability | What Happens |
|------|---------------------|--------------|
| 1. Query Alerts | **Splunk REST API** (`/services/search/jobs`) | Runs `index=notable \| stats count, values(src_ip)...` to aggregate alert groups |
| 2. Time Analysis | **Splunk REST API** | Runs `\| timechart span=2h count` per alert for time distribution patterns |
| 3. AI Classification | **Splunk AI Toolkit** (`\| ai` command) | Invokes `foundation-sec-1.1-8b-instruct` hosted model via `\| makeresults \| eval prompt=... \| ai predict model="foundation-sec-1.1-8b-instruct"` |
| 4. Save Rules | **Splunk REST API** (`/servicesNS/.../saved/searches`) | Updates saved searches with generated NOT clauses |

The **Foundation-Sec-1.1-8b-instruct** model runs natively within the Splunk platform — no external API calls, no GPU setup, no data egress. See [`server/services/splunk.js`](server/services/splunk.js) for the complete integration code.

---

## ✨ Features

- **Automated Alert Triage** — Queries top 50 notable event groups from Splunk
- **AI-Powered Classification** — Foundation-Sec-1.1-8b classifies each group as TRUE_POSITIVE, FALSE_POSITIVE, or REVIEW_NEEDED
- **Suppression Rule Generation** — Generates minimal SPL `NOT` clauses for false positives
- **One-Click Rule Deployment** — Save suppression rules directly to Splunk saved searches
- **Visual Analytics Dashboard** — Color-coded table, confidence bars, volume reduction metrics
- **Demo Mode** — Full UI testing without a live Splunk instance (12 realistic mock alert groups)

### UI Highlights

| Feature | Detail |
|---------|--------|
| Color-coded rows | 🟢 Green = False Positive, 🔴 Red = True Positive, 🟡 Yellow = Review Needed |
| Summary banner | Analyzed count, suppressible count, true positives, review needed, volume reduction % |
| SPL code blocks | Syntax-highlighted with copy-to-clipboard |
| Sortable table | Click any column header to sort |
| Dark cybersecurity theme | Glassmorphism, animated radar logo, grid background |

![Suppression Rules](docs/suppression_rules.png)

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+
- **Splunk Cloud** or **Splunk Enterprise** with:
  - Notable events in `index=notable`
  - Splunk AI Toolkit with Foundation-Sec-1.1-8b model enabled
  - Bearer token authentication

### Installation

```bash
git clone https://github.com/AstaadDahiya/AlertFatigue.git
cd AlertFatigue
npm run install-all
```

### Configuration

```bash
cp .env.example .env
```

Edit `.env` with your Splunk credentials:

```env
SPLUNK_HOST=https://your-splunk-instance:8089
SPLUNK_TOKEN=your-bearer-token
SPLUNK_VERIFY_SSL=false

# Optional: Direct endpoint for DSDL-hosted Foundation-Sec
SPLUNK_FOUNDATION_SEC_ENDPOINT=https://your-model-endpoint/v1/chat/completions
```

### Run

```bash
npm run dev
```

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3001

### Demo Mode

If `SPLUNK_HOST` is not set, AlertFatigue runs in demo mode with 12 realistic mock alert groups — no Splunk instance required for UI testing.

---

## 📂 Project Structure

```
AlertFatigue/
├── server/                          # Express backend
│   ├── index.js                     # Entry point (:3001)
│   ├── routes/
│   │   └── analyze.js               # POST /analyze, POST /save-rule
│   └── services/
│       └── splunk.js                # Splunk REST API + AI Toolkit integration
├── client/                          # React frontend (Vite)
│   ├── index.html                   # SEO-optimized entry
│   ├── vite.config.js               # Dev proxy → :3001
│   └── src/
│       ├── index.css                # Design system tokens
│       ├── App.jsx / App.css        # Root component + global styles
│       └── components/
│           ├── Dashboard.jsx        # Main dashboard layout
│           ├── SummaryBanner.jsx    # Metric cards with animations
│           ├── AlertTable.jsx       # Sortable, color-coded data grid
│           ├── SuppressionRules.jsx # SPL code blocks + save actions
│           └── StatusIndicator.jsx  # Analysis progress animation
├── docs/                            # Documentation assets
│   ├── architecture.png             # Architecture diagram
│   ├── dashboard.png                # Dashboard screenshot
│   └── suppression_rules.png        # Rules section screenshot
├── .env.example                     # Environment variable template
├── LICENSE                          # MIT License
└── package.json                     # Root workspace scripts
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/analyze` | Query Splunk, analyze patterns, classify with Foundation-Sec AI |
| `POST` | `/api/save-rule` | Save a suppression rule to a Splunk saved search |
| `GET` | `/api/health` | Health check — returns `{ mode: "live" \| "demo" }` |

### POST /api/analyze Response

```json
{
  "alertGroups": [
    {
      "alertName": "Brute Force Access Behavior Detected",
      "count": 1847,
      "srcIps": ["10.0.12.55", "10.0.12.56"],
      "timePattern": "Consistent every 2h — automated scanner",
      "classification": "FALSE_POSITIVE",
      "confidence": 0.94,
      "reason": "Highly regular pattern from vulnerability scanner IPs...",
      "suppressionSpl": "NOT (src_ip IN (\"10.0.12.55\", \"10.0.12.56\") AND alert_name=\"Brute Force Access Behavior Detected\")"
    }
  ],
  "summary": {
    "totalAnalyzed": 12,
    "suppressible": 7,
    "truePositives": 4,
    "reviewNeeded": 1,
    "volumeReduction": 92
  }
}
```

---

## 🧠 Splunk AI Integration Details

### Primary: Splunk AI Toolkit (| ai command)

The preferred classification path uses Splunk's native `| ai` SPL command to invoke the hosted Foundation-Sec model:

```spl
| makeresults
| eval prompt="Analyze this alert group: Alert Name: Brute Force..."
| ai predict model="foundation-sec-1.1-8b-instruct" prompt=prompt
```

This runs entirely within Splunk — no data leaves the platform.

### Fallback: Direct Endpoint (DSDL)

For environments where Foundation-Sec is self-hosted via DSDL (vLLM, ollama, transformers), configure `SPLUNK_FOUNDATION_SEC_ENDPOINT` for direct HTTP inference.

### Classification Output

The model returns structured JSON:

```json
{
  "classification": "FALSE_POSITIVE",
  "confidence": 0.94,
  "reason": "Highly regular pattern from internal vulnerability scanner IPs",
  "suppression_spl": "NOT (src_ip IN (\"10.0.12.55\") AND alert_name=\"Brute Force\")"
}
```

---

## 🛡️ Security Considerations

- **No data egress** — Foundation-Sec runs natively within Splunk Cloud
- **Bearer token auth** — All Splunk API calls use configurable bearer tokens
- **SSL configurable** — Self-signed cert support for development environments
- **No credentials in code** — All secrets via environment variables

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).

---

## 🏆 Hackathon Submission

**Splunk Agentic Ops Hackathon 2026**

- **Category**: Security Operations Automation
- **Splunk AI Used**: Foundation-Sec-1.1-8b-instruct (hosted model via AI Toolkit)
- **Built**: June 2026 (new project)
- **License**: MIT (OSI-approved)
- **Repository**: [github.com/AstaadDahiya/AlertFatigue](https://github.com/AstaadDahiya/AlertFatigue)
