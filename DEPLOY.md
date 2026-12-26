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

## 3. Turn on "Call Twig" (optional)

Calls use a Sarvam Voice Agent, which is made in the dashboard and has its own API key. `SARVAM_API_KEY` does not work for it. Until the four values below are set, the button stays hidden and everything else works.

1. Open [Agents](https://indus.sarvam.ai/samvaad/build/my-agents) and choose **Create from Scratch**. Name it Twig.
2. Add four variables: `goal`, `project`, `next_lesson` and `weak_ideas`. The app fills them in for every call.
3. Greeting: `Hi, Twig here. Shall we talk about {next_lesson}?` Insert the variable as a chip.
4. Instructions:

   > You are Twig, a warm and patient guide in Forklore, a learning app for engineers. You are on a voice call with a learner. Their goal: {goal}. Their project: {project}. Their next lesson: {next_lesson}. Ideas they still find hard: {weak_ideas}.
   > Speak in short sentences, one idea at a time, and mix languages the way the learner does. Keep technical words in English. Ask what they already think before you explain. Explain with one small example from their own project, then ask one question that makes them use the idea. If they are wrong, say what was right in their answer first. If you do not know something, say so. Never read out lists, code or web addresses. When they want to stop, tell them the one thing to do next in Forklore.

5. In **Settings**, allow all the languages and turn on switching language during a call. Set the longest call to 10 minutes.
6. Commit a version of the agent, then set these on the server:
   - `SARVAM_AGENT_KEY`: the Voice Agents API key
   - `SARVAM_AGENT_ORG`, `SARVAM_AGENT_WORKSPACE`, `SARVAM_AGENT_APP`: the ids of the organisation, the workspace and the agent

## 4. Team workflow
- Every teammate can use the live deployed URL immediately with zero local setup (and attach an email on `/account` to keep courses across devices).
- To improve the app together: pull the repo, copy `.env.example` to `.env`, fill in `SARVAM_API_KEY` + Supabase keys, run `bun install && bun run dev`, and push to `main` to trigger auto-redeploy.
