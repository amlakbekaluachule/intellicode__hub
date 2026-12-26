<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0f172a,55:4c1d95,100:8b5cf6&height=200&section=header&text=%F0%9F%A7%A0%20Intellicode%20Hub&fontSize=44&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=AI-Driven%20Code%20Analysis%20%26%20Intelligent%20Suggestions&descAlignY=58&descSize=16" width="100%" alt="Intellicode Hub — AI-Driven Code Analysis" />

**Understand any codebase faster.**<br/>
Intellicode Hub analyzes source code, generates intelligent insights, and supports more efficient software development workflows.

<br/>

<a href="https://github.com/amlakbekaluachule/intellicode__hub/stargazers"><img src="https://img.shields.io/github/stars/amlakbekaluachule/intellicode__hub?style=for-the-badge&color=8b5cf6&logo=github&logoColor=white&label=Stars" alt="GitHub stars" /></a>
<a href="https://github.com/amlakbekaluachule/intellicode__hub/network/members"><img src="https://img.shields.io/github/forks/amlakbekaluachule/intellicode__hub?style=for-the-badge&color=4c1d95&logo=github&logoColor=white&label=Forks" alt="GitHub forks" /></a>
<a href="https://github.com/amlakbekaluachule/intellicode__hub/issues"><img src="https://img.shields.io/github/issues/amlakbekaluachule/intellicode__hub?style=for-the-badge&color=0f172a&logo=github&logoColor=white&label=Issues" alt="GitHub issues" /></a>


<a href="https://amlakbekaluachule.github.io/intellicode__hub/"><img src="https://img.shields.io/badge/%F0%9F%9A%80_Live_Demo-Try_it_now-8b5cf6?style=for-the-badge" alt="Live demo" /></a>
<br/><br/>

<img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
<img src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
<img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
<img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
<img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
<img src="https://img.shields.io/badge/PostgreSQL-316192?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
<img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />

</div>

---

## 💡 The Problem

Modern development means navigating large codebases, understanding unfamiliar logic, and maintaining quality at scale. Intellicode Hub is a centralized place where AI assistance plugs directly into real development workflows — so comprehension keeps up with the code.

## ✨ Key Features (full app — see "Demo vs. full app" under Live Demo)

| | Feature | What it does |
|---|---|---|
| 🔎 | **Source code analysis** | Intelligent parsing and analysis of your codebase |
| 🤖 | **AI-assisted understanding** | Context-aware explanations and suggestions as you work |
| 🧩 | **Modular architecture** | Built to extend with new AI-powered developer tools |
| 🔐 | **Auth built in** | Google OAuth (Passport) + JWT sessions on the backend |
| 🎨 | **Clean interface** | React + Tailwind, routed with React Router |
| 📈 | **Scalable foundation** | Express/PostgreSQL backend ready for future integrations |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    A[👩‍💻 Developer] --> B[React + Vite Frontend<br/>Tailwind CSS]
    B --> C[Express API<br/>Node.js]
    C --> D[🧠 AI Analysis<br/>code understanding + suggestions]
    C --> E[(PostgreSQL)]
    C --> F[🔐 Passport<br/>Google OAuth + JWT]
    D --> B
```

- **Frontend** — React 18 + Vite, React Router, Tailwind CSS. Dev server proxies API calls to the backend, so no CORS setup is needed locally.
- **Auth** — Email/password (scrypt-hashed) and Google OAuth (Passport), both issuing JWTs the SPA sends as `Authorization: Bearer <token>`.
- **Data** — PostgreSQL via `pg` when `DATABASE_URL` is set (schema auto-created); an in-memory store otherwise so a fresh clone runs with zero setup.
- **Backend** — Node.js/Express API with PostgreSQL (`pg`), Passport Google OAuth, and JWT auth
- **AI / ML** — Model-driven code analysis and reasoning

---

## 🚀 Live Demo

**[▶ Open the live playground](https://amlakbekaluachule.github.io/intellicode__hub/)** — paste JS/Python and get live complexity metrics, a call graph, line-by-line code smells, and health gauges, all in the browser (`docs/`, GitHub Pages).

> **Demo vs. full app — please read.** The live playground is a **static
> browser demo** (plain JavaScript in `docs/`, no build step, no server):
> sign-in/sign-up accounts live only in your browser's `localStorage`, the
> "AI explain" panel is a local rule-based analyzer (no API key, no backend
> call unless you point it at a deployed API yourself), the terminal only
> runs a small set of built-in commands, and "Run Test Suite" is a simulated
> run, not real test execution. The **full app** is the code in `frontend/`
> and `backend/` below: a React + Vite SPA talking to a Node/Express API
> with PostgreSQL persistence, Google OAuth (Passport) + JWT auth, and real
> `/ai/complete` / `/ai/explain` endpoints (OpenAI when `OPENAI_API_KEY` is
> set, a local fallback otherwise). Run it via Quick Start below.

Deploying/scaling the backend: one-click `render.yaml` blueprint (API + managed Postgres) and the full playbook in [docs/SCALING.md](docs/SCALING.md).

## 🚀 Quick Start

**Option A — Docker (PostgreSQL included):**

```bash
git clone https://github.com/amlakbekaluachule/intellicode__hub.git
cd intellicode__hub
docker compose up --build
# Frontend http://localhost:5173 · API http://localhost:5000/health
```

**Option B — Local Node (≥18):**

```bash
git clone https://github.com/amlakbekaluachule/intellicode__hub.git
cd intellicode__hub

# Backend — http://localhost:5000
cd backend
cp .env.example .env   # optional locally; see comments in the file
npm install
npm run dev

# Frontend — http://localhost:5173, in a second terminal
cd ../frontend
npm install
npm run dev
```

Register an account in the UI, create a project, and open it in the editor.
Without `DATABASE_URL` the API uses an in-memory store (data resets on
restart); set it in `backend/.env` for PostgreSQL persistence. Google sign-in
activates when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set (redirect URI:
`http://localhost:5000/auth/google/callback`), and AI completions use OpenAI
when `OPENAI_API_KEY` is set, with a local fallback otherwise.

### API

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | — | Status, database mode, OAuth/AI configuration |
| POST | `/auth/register` · `/auth/login` | — | Email/password auth → JWT |
| GET | `/auth/google` → `/auth/google/callback` | — | Google OAuth → JWT via SPA callback |
| GET | `/auth/me` | JWT | Current user |
| GET/POST | `/projects` | JWT | List / create your projects |
| GET/PUT/DELETE | `/projects/:id` | JWT | Read / update (incl. editor files) / delete |
| POST | `/projects/:id/publish` | JWT | Publish or unpublish |
| GET | `/projects/public` | — | Community listing of published projects |
| POST | `/ai/complete` · `/ai/explain` | JWT | AI code completion / explanation |

### Testing

```bash
cd backend
npm install
npm test
```

The suite (Node's built-in test runner, no extra framework) boots the real
Express app and drives it over HTTP in both data modes:

- **`test/smoke.test.js`** — in-memory mode: health, register/login/me,
  auth failures, project CRUD + publish/public, owner scoping, AI
  complete/explain, Google-unconfigured redirects, logout.
- **`test/postgres.test.js`** — the production PostgreSQL SQL/model layer
  (schema creation, parameterized queries, JSONB files, publish/public JOIN,
  Google find-or-create user provisioning) run against
  [pg-mem](https://github.com/oguimbal/pg-mem), an in-process PostgreSQL
  emulation, so no live database is needed.

External services have testable local equivalents, so a fresh clone is fully
exercisable with zero secrets: email/password auth stands in for Google
OAuth (which activates when its credentials are set, and otherwise redirects
with a clear `google_not_configured` error), and the local AI fallback stands
in for OpenAI (which activates when `OPENAI_API_KEY` is set).

---

## 📁 Project Structure

```
intellicode__hub/
├── frontend/          # React + Vite + Tailwind client
│   └── src/           # pages, components, context, api client
├── backend/           # Express API · PostgreSQL · Google OAuth + JWT
│   ├── src/           # routes, controllers, models, middleware, config
│   └── test/          # smoke (in-memory) + PostgreSQL (pg-mem) suites
├── docs/              # static browser demo (plain JS, GitHub Pages) + SCALING.md
├── docker-compose.yml # PostgreSQL + backend + frontend
└── README.md
```

---

<div align="center">

Built by [**Amlakbekalu Achule**](https://github.com/amlakbekaluachule) · Columbia University

<sub>If Intellicode Hub helps you or sparks an idea, a ⭐ helps other builders find it.</sub>

</div>
