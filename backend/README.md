# AI Requirement Analyzer — Backend

Node.js + Express backend for the **Infospark AI Requirement Analysis & Project Scope Generator**.

---

## Tech Stack

| Layer      | Technology                        |
|------------|-----------------------------------|
| Runtime    | Node.js 18+                       |
| Framework  | Express.js                        |
| Database   | PostgreSQL via Supabase            |
| AI Layer   | Anthropic Claude (claude-sonnet-4-6) |
| PDF Export | PDFKit                            |
| Validation | express-validator                 |
| Logging    | Winston + Morgan                  |

---

## Project Structure

```
backend/
├── config/
│   ├── supabase.js        # Supabase client (admin + public)
│   ├── logger.js          # Winston logger
│   └── schema.sql         # Database schema — run in Supabase SQL editor
├── src/
│   ├── server.js          # Express app entry point
│   ├── routes/
│   │   └── projects.js    # All project routes
│   ├── controllers/
│   │   └── projectController.js  # Business logic
│   ├── services/
│   │   ├── aiService.js   # Claude API integration
│   │   └── pdfService.js  # PDF generation
│   └── middleware/
│       ├── validate.js    # express-validator middleware
│       ├── errorHandler.js
│       └── rateLimiter.js
├── .env.example
└── package.json
```

---

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your real keys
```

### 3. Set up Supabase database
1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run the contents of `config/schema.sql`
3. Copy your project URL and keys into `.env`

### 4. Get Anthropic API key
Sign up at [console.anthropic.com](https://console.anthropic.com) and add your key to `.env`.

### 5. Run the server
```bash
# Development (with hot-reload)
npm run dev

# Production
npm start
```

---

## API Reference

Base URL: `http://localhost:5000/api`

### Health Check
```
GET /health
```

---

### Projects

#### Create & Analyze Project
```
POST /api/projects
Content-Type: application/json

{
  "title": "E-Commerce Platform",
  "raw_requirement": "We need an online store where customers can browse products, add to cart, checkout, and track orders. We also need an admin panel to manage inventory and orders."
}
```
**Response:** `202 Accepted` — Analysis runs in the background.
```json
{
  "message": "Project created. Analysis in progress.",
  "project_id": "uuid",
  "status": "analyzing"
}
```

#### Poll Analysis Status
```
GET /api/projects/:id/status
```
Returns: `pending | analyzing | completed | failed`

#### Get Project + Scope
```
GET /api/projects/:id
```
Returns the full project and its latest AI-generated scope.

#### List All Projects
```
GET /api/projects?page=1&limit=10&status=completed
```

#### Refine Scope with Feedback
```
POST /api/projects/:id/refine
Content-Type: application/json

{
  "feedback": "Add a mobile app module for iOS and Android. Change timeline to 12 weeks."
}
```

#### Export PDF Report
```
GET /api/projects/:id/export
```
Returns a `application/pdf` binary download.

#### Delete Project
```
DELETE /api/projects/:id
```

---

## Scope JSON Structure (AI Output)

```json
{
  "summary": "...",
  "complexity": "Medium",
  "estimated_weeks": 8,
  "team_size_min": 3,
  "team_size_max": 5,
  "features": [
    {
      "id": "F001",
      "name": "User Authentication",
      "description": "...",
      "priority": "Must Have",
      "module": "Auth Module",
      "complexity": "Medium"
    }
  ],
  "modules": [...],
  "tech_recommendations": {
    "frontend": "React + Tailwind CSS — fast UI dev",
    "backend": "Node.js + Express — team familiarity",
    "database": "PostgreSQL / Supabase — relational + auth built-in",
    "ai_layer": "Python + LangChain — LLM orchestration",
    "devops": "Vercel (frontend) + Railway (backend)"
  },
  "risks": [...],
  "milestones": [...],
  "implementation_notes": "..."
}
```

---

## Frontend Integration (React)

```javascript
// 1. Submit requirement
const res = await fetch('/api/projects', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title, raw_requirement }),
});
const { project_id } = await res.json();

// 2. Poll for completion
const poll = setInterval(async () => {
  const s = await fetch(`/api/projects/${project_id}/status`).then(r => r.json());
  if (s.status === 'completed') {
    clearInterval(poll);
    // 3. Fetch full scope
    const data = await fetch(`/api/projects/${project_id}`).then(r => r.json());
    setScope(data.scope);
  }
}, 3000);

// 4. Export PDF
window.open(`/api/projects/${project_id}/export`);
```

---

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Server port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase admin key (server only!) |
| `ANTHROPIC_API_KEY` | Claude API key |
| `FRONTEND_URL` | Allowed CORS origin |
| `RATE_LIMIT_MAX_REQUESTS` | Max general requests per 15 min |
| `AI_RATE_LIMIT_MAX` | Max AI analysis calls per 15 min |
