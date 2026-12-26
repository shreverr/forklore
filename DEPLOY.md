# Deploying Forklore for the team

Forklore ships as a single Docker image (**Bun + Next.js 16 + Chromium + Indic fonts**) powered by **Sarvam Token Factory (`LLM_PROVIDER=sarvam`)** and a hosted **Supabase** project—no local `claude` CLI needed.

## 1. Create & configure hosted Supabase (once)

```bash
supabase login
supabase projects create forklore --region ap-south-1
supabase link --project-ref <PROJECT_REF>
supabase db push
```

In the Supabase Dashboard (**Authentication → Settings / Providers**):
1. Turn **ON** **Anonymous Sign-Ins** (lets teammates and judges start right away).
2. Add your deployed URL to **Redirect URLs** (e.g. `https://forklore.up.railway.app/**`).
3. Copy **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`) and **Publishable key** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

## 2. Deploy the Docker app (pick one)

> **Important:** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are read at **build time** (for both the browser bundle and `Content-Security-Policy`). Make sure they are set before the first build.

### Option A: Railway (recommended)
1. Push this repo to GitHub.
2. Create a new Railway project → **Deploy from GitHub repo**. It picks up `Dockerfile` and `railway.toml` automatically.
3. Add environment variables:
   - `SARVAM_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `LLM_PROVIDER=sarvam`
   - `SARVAM_TOKEN_FACTORY_MODEL=glm5.3-flash`
   - `SARVAM_FAST_MODEL=sarvam-105b-conversations`
   - `DAILY_LESSONS=20`
   - `DAILY_UPLOADS=10`
4. Open `/api/health` to confirm `ok`, `sarvamConfigured`, and `supabaseConfigured` are all `true`.

### Option B: Render
1. Push to GitHub → **New → Blueprint** → select this repo (`render.yaml`).
2. Fill in `SARVAM_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

### Option C: Fly.io
```bash
fly launch --copy-config --no-deploy
fly secrets set SARVAM_API_KEY=...
fly deploy \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

## 3. Team workflow
- Every teammate can use the live deployed URL immediately with zero local setup (and attach an email on `/account` to keep courses across devices).
- To improve the app together: pull the repo, copy `.env.example` to `.env`, fill in `SARVAM_API_KEY` + Supabase keys, run `bun install && bun run dev`, and push to `main` to trigger auto-redeploy.
