# Intellicode Hub — Backend

Express API (Node ≥18, ESM): JWT auth (email/password + Google OAuth via
Passport), projects CRUD, and AI completion/explanation endpoints.

```bash
cp .env.example .env   # optional locally — see comments in the file
npm install
npm run dev            # http://localhost:5000/health
```

PostgreSQL is used when `DATABASE_URL` is set (schema auto-created on boot);
otherwise an in-memory store is used and data resets on restart.
