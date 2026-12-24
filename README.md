# Portfolio / CV website

**Live site: <https://portfolio-e7vh.onrender.com>**

My personal website: my CV (profile, experience, education, skills), a contact form, and a **projects section that fills itself from GitHub**. When I create or push to a repository, it appears on the site automatically.

| Layer    | Tech |
|----------|------|
| Backend  | Django 5 + Django REST Framework, PostgreSQL (SQLite locally), Django admin for editing content |
| Frontend | React 18 + TypeScript + Vite, React Router, Markdown rendering of READMEs |
| Hosting  | One Docker image (Django serves the API **and** the built React app via WhiteNoise); Render blueprint (`render.yaml`) included |
| Automation | Hourly GitHub Action + GitHub webhooks + a "Sync now" button in the admin |

```
.
├── backend/            Django project
│   ├── config/         settings, urls
│   └── core/           models, API, GitHub sync, admin, tests
├── frontend/           React app (src/pages, src/components)
├── Dockerfile          builds the frontend, then runs Django + gunicorn
├── render.yaml         one-click deploy on Render (web service + Postgres)
└── .github/workflows/  CI tests + hourly GitHub sync
```

## How the auto-update works

Each of my GitHub repositories becomes a **Project**. A sync:

- **adds new repos** (title from the repo name, summary from the repo description, page content from the README);
- **refreshes existing ones** (stars, language, topics, README after each push);
- **hides deleted repos** (edits made in the admin are never lost).

A sync runs in three ways:

1. **Every hour**, via `.github/workflows/sync.yml`. This is what picks up brand-new repositories.
2. **Instantly**, via a GitHub webhook on push/edit events.
3. **On demand**, via the **Sync from GitHub now** button in *Admin → Projects*, or `python manage.py sync_github`.

Everything stays editable in the admin:

- **Visible**: show or hide a project.
- **Featured**: pin a project to the home page.
- **Lock content**: keep a hand-written title and description; the sync then only updates the stats.

Projects that aren't on GitHub can be added by hand too (Excel models, papers and so on).

> **Private repos:** they're imported but **hidden by default**, so nothing private goes public by accident. To show one, tick *Visible* in the admin, or set `GITHUB_PUBLISH_PRIVATE_REPOS=1`. Links to private repos are never shown to visitors. To see private repos at all, the sync needs a `GITHUB_TOKEN`.

## Run it locally

Requires Python 3.12+ and Node 20+.

```bash
# Backend (terminal 1)
cd backend
python -m venv ../.venv && source ../.venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # then edit values
python manage.py migrate
python manage.py seed_portfolio   # loads the CV from backend/content/cv.json
python manage.py createsuperuser  # admin login
python manage.py sync_github      # pull in GitHub repos
python manage.py runserver        # http://localhost:8000/admin

# Frontend (terminal 2)
cd frontend
npm install
npm run dev                       # http://localhost:5173 (proxies /api to Django)
```

The CV content lives in `backend/content/cv.json` and is loaded by `seed_portfolio`. It only fills empty sections, so edits made in the admin are kept. After changing the file, run `python manage.py seed_portfolio --replace` to reload it (projects synced from GitHub are never touched). Day-to-day edits, a photo URL and a CV link go in <http://localhost:8000/admin>.

Run the tests with `python manage.py test` (backend) and `npm run build` (frontend, includes type-checking).

## Deploy (Render, free tier)

1. Push this repo to GitHub, then in Render choose **New → Blueprint** and select it. `render.yaml` creates the web service and a Postgres database, and generates `DJANGO_SECRET_KEY`, `SYNC_API_TOKEN` and `GITHUB_WEBHOOK_SECRET`.
2. Optional: set `GITHUB_TOKEN` to a [fine-grained token](https://github.com/settings/personal-access-tokens) with read-only access to public repositories.
3. In the service's **Environment** tab, set `DJANGO_SUPERUSER_USERNAME`, `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`, then save (this redeploys). On every start the site runs migrations, loads `content/cv.json` into empty sections and creates that admin user if it doesn't exist yet, so no Shell access is needed (Render's free plan has none). Then log in at `/admin` and click **Projects → Sync from GitHub now**.
4. **Hourly auto-sync:** in this GitHub repo, go to *Settings → Secrets and variables → Actions* and add:
   - `PORTFOLIO_URL`: the site URL, e.g. `https://portfolio-xxxx.onrender.com`
   - `PORTFOLIO_SYNC_TOKEN`: the `SYNC_API_TOKEN` value from Render
5. **Instant updates (optional):** in a repo's *Settings → Webhooks*, add:
   - Payload URL: `https://portfolio-e7vh.onrender.com/api/github/webhook/`
   - Content type: `application/json`
   - Secret: the `GITHUB_WEBHOOK_SECRET`
   - Events: *Pushes* and *Repositories*

   (A GitHub App or org webhook covers all repos at once. The hourly sync catches new repos either way.)

> **Free plan notes:** the site sleeps after 15 minutes without visitors, so the first visit afterwards takes about a minute to load. Render's free Postgres database expires after 30 days. Before then, upgrade it or point `DATABASE_URL` at another free Postgres host (e.g. Neon). CV content reloads automatically from `content/cv.json` and projects re-sync from GitHub, but edits made only in the admin would need redoing.

The Docker image runs on any container host too (Fly.io, Railway, a VPS). Set the same environment variables there; see `backend/.env.example`.

> **CV file uploads:** free hosts usually wipe local disk on redeploy. Keep the CV PDF somewhere permanent (Google Drive, or a file in a GitHub repo) and paste the link into *Profile → CV url*.

## API

| Endpoint | Description |
|---|---|
| `GET /api/profile/` | Profile / about |
| `GET /api/projects/?search=&language=&ordering=-stars` | Visible projects |
| `GET /api/projects/<slug>/` | Project detail (README markdown) |
| `GET /api/experience/`, `/api/education/`, `/api/skills/` | CV sections |
| `GET /api/stats/` | Counts and languages |
| `POST /api/contact/` | Contact form (rate limited, honeypot spam filter) |
| `POST /api/sync/` | Full GitHub sync, needs `Authorization: Bearer <SYNC_API_TOKEN>` |
| `POST /api/github/webhook/` | GitHub webhook receiver (HMAC-SHA256 verified) |
