# Intelligent Next Best Action (NBA) Platform

An AI-powered multi-agent Customer Success platform for SaaS teams. The system analyzes customer meeting transcripts, queries RAG playbooks, checks historical client interactions in MongoDB, and suggests prioritized, actionable Next Best Actions for CSMs to approve or dismiss in a premium dark-mode dashboard.

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Next.js Frontend                         │
│   (Dashboard UI - Presets, History Feed, Action Approval)   │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ↓ (POST /api/analyze)
┌─────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                          │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │           PLANNER AGENT (Orchestrator)              │  │
│  │  - Orchestrates multi-agent execution pipeline      │  │
│  │  - Saves recommendations to MongoDB actions table    │  │
│  └──────────────────────────────────────────────────────┘  │
│         │            │             │            │           │
│         ↓            ↓             ↓            ↓           │
│   ┌──────────┐ ┌──────────┐ ┌────────────┐ ┌──────────┐     │
│   │SENTIMENT │ │KNOWLEDGE │ │  HISTORY   │ │RECOMMEND │     │
│   │  AGENT   │ │  AGENT   │ │   AGENT    │ │  AGENT   │     │
│   └──────────┘ └──────────┘ └────────────┘ └──────────┘     │
│         │            │             │            │           │
│    [Sentiment    [Playbook     [MongoDB       [Final        │
│     & Signals]  Similarity]  Interaction]  Next Actions]    │
└─────────────────────────────────────────────────────────────┘
                      │
       ┌──────────────┼──────────────┐
       ↓              ↓              ↓
  ┌─────────┐  ┌─────────────┐  ┌──────────┐
  │  LLM    │  │ MongoDB     │  │Embedding │
  │ Engine  │  │ Database    │  │  Model   │
  │ (Groq/  │  │ (Memory &   │  │ (Sentence│
  │ Gemini) │  │  Actions)   │  │ Transf.) │
  └─────────┘  └─────────────┘  └──────────┘
```

---

## 🚀 Getting Started (Run Locally)

### Prerequisites
- Python 3.10+
- Node.js 18+ & NPM
- MongoDB running locally on `mongodb://localhost:27017`

### 1. Database Seeding & Backend setup
1. Open your terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Activate the python virtual environment:
   - On Windows:
     ```powershell
     .\venv\Scripts\activate
     ```
   - On Unix/macOS:
     ```bash
     source venv/bin/activate
     ```
3. Copy `.env.example` to `.env` and fill in your keys (e.g. `GROQ_API_KEY` or `GEMINI_API_KEY`):
   ```bash
   cp .env.example .env
   ```
4. Run the database seeding script to populate default customer histories:
   ```bash
   python scripts/seed.py
   ```
5. Start the FastAPI development server:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

### 2. Frontend setup
1. In a new terminal window, navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install npm dependencies (if not already done):
   ```bash
   npm install
   ```
3. Launch the Next.js development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to: **`http://localhost:3000`**

---

## ✨ Features

- **Multi-Agent Orchestration**: Modular agent separation (Sentiment, Knowledge Retrieval, Customer History, Recommendation, and Planner Orchestrator).
- **RAG Integration**: Query 8 distinct SaaS Customer Success playbooks in the background using `SentenceTransformer` local vector embeddings.
- **Dynamic Memory Feedback Loop**: Approving an action writes to the customer's interaction history in MongoDB, updating Account Memory and future recommendation signals immediately.
- **Simulation Presets**: Simulate pricing risks, outage escalations, upsell triggers, and leadership departures in one click.
- **Premium Interface**: Neon-indigo dark-mode layouts, detailed playbook evidence segments, and real-time toast confirmations.

---

## 🛠️ Technology Stack

- **Backend**: FastAPI, Python 3.13, Pydantic v2
- **Vector Search / Embedding**: `sentence-transformers` (all-MiniLM-L6-v2), `scikit-learn` (cosine similarity)
- **Database**: MongoDB, PyMongo
- **LLM Integrations**: Groq (Llama 3.3 70B / 3.1 8B), Google GenAI SDK (Gemini 2.0 Flash) fallback
- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS v4, TypeScript

---

## 📝 Key Assumptions
1. MongoDB is running on the default local URI `mongodb://localhost:27017`.
2. The user has access to a Groq API key or Gemini API key configured in `backend/.env`.
3. Sentiment and Recommendation LLM calls fall back to rule-based triggers and default actions if external services are rate-limited or unconfigured.
