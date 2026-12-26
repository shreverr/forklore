# Forklore

Name something you want to be able to do. Forklore asks about your goal, checks what you already know, plans a short course, and teaches only the gap, in English or ten Indian languages. It can also start from a research paper.

## Who does what

| Part | Provider |
| --- | --- |
| Goal questions, goal card, level check, syllabus, lessons, side lessons, feedback | Claude through the `claude` CLI, or **Sarvam Token Factory** (`LLM_PROVIDER=sarvam`, or automatic fallback in `auto` mode) |
| Reading PDFs, scans and Word files | Sarvam Document AI (Parse) |
| Lesson voice and live voice replies from Twig | Sarvam Bulbul v3 |
| Speaking a goal, answer or voice question with custom lesson vocab | **Sarvam Dictate** (`/v2/dictate`), falling back to **Sarvam Saaras v4** |
| Showing a lesson in the learner's language | Sarvam 105B, many texts at once, checked for script and numbers; Mayura redoes any text that fails |
| Streaming Ask Twig, Simpler / Deeper / Analogy rewrites, inline Forks, and workspace coaching | Sarvam-105B conversations, streamed |
| Calibrated multilingual answer grading, Ask Twig intent & prerequisite-gap fork triage, and workspace output classification | **Sarvam Prism** (`/v2/systemone`, System-1 decisions API) |
| Solving each quiz without the answer key | Sarvam-105B. Where it disagrees with the key, Claude solves the question afresh, and it is dropped if the key still looks wrong |
| Facts and source pages for lessons that Sarvam's models write | **Sarvam Managed Agents**, the code API for Cowork agents: an agent with web search. A source is shown only if the agent's own searches returned that page |
| Lessons read aloud in the learner's own voice, in all eleven languages | **Sarvam voice cloning** from Content Studio (`/voices/create`, `/voices/clone`). The learner agrees first and can delete the voice at any time |
| Calling Twig about a course: Twig knows the goal, the next lesson and the weak ideas before picking up | **Sarvam Voice Agents**, through their browser SDK. The button appears once an agent is set up, see `DEPLOY.md` |
| Sign-in and all saved data | Supabase, with row level security |

## Stack

Next.js 16 (App Router), TypeScript, Bun, Tailwind CSS 4, shadcn/ui on Radix, TanStack Query for server data, TanStack Store for app state, Zod for every AI answer, Motion, Lucide icons, Supabase.

## Run it

You need Bun, Docker, the Supabase command line and Claude Code.

1. `bun install`
2. `supabase start`
3. Copy `.env.example` to `.env`. Fill in `SARVAM_API_KEY` from https://dashboard.sarvam.ai and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `supabase status`.
4. `claude auth login`
5. `bun run dev`, then open http://localhost:4180. For the production build, use `bun run build` and `bun run start`.

Sign-in emails from local Supabase arrive at http://127.0.0.1:54424.

`bun test` runs the rules and every API route against local Supabase, with stand-ins for Claude and Sarvam, so it costs nothing. `bun run typecheck` checks the types.

If the dev server shows 404 for a page you just added in a new folder, restart it. Next's file watcher can miss new folders under Bun.

## Use a hosted Supabase project

1. `supabase link --project-ref <ref>`, then `supabase db push`
2. In Authentication, turn on anonymous sign-ins and add the app's address to the redirect URLs.
3. Put the project's URL and publishable key in `.env`.

## Files

| Path | Holds |
| --- | --- |
| `src/app` | Pages, and the API: one typed route for JSON actions, one for uploads, one for speech |
| `src/server/actions.ts` | Everything the page can ask for, with its input check. The client's types come from here |
| `src/server/ai.ts` | Calls to Claude Code and Sarvam, and the disk cache for speech and translation |
| `src/server/research.ts` | The lesson researcher. It creates and deploys its own agent on the Sarvam account the first time it is needed |
| `src/server/voices.ts`, `src/app/api/voice` | A learner's own voice: saving, speaking and deleting |
| `src/app/api/call`, `src/components/app/call-twig.tsx` | Calls to Twig. The server picks the agent and keeps its key |
| `src/server/prompts.ts`, `src/lib/schemas.ts` | Prompts, and the one definition of each AI answer: type, check and JSON schema |
| `src/server/check.ts` | Checks every lesson passes before it is saved: answers, formulas, diagrams, paper quotes |
| `src/lib/logic.ts` | Rules with no network: safe formulas, level check, review gaps, quote matching |
| `src/lib/data.ts`, `src/lib/stores.ts` | TanStack Query hooks for saved work; TanStack Stores for preferences, setup and sign-in |
| `src/server/tryout.ts` | Plays every interactive to the end in headless Chrome before it is saved. Needs Chrome (`CHROME_BIN`) |
| `.claude/skills/forklore-interactive` | The rules Claude follows for an interactive, and the page it runs in. The app reads both |
| `src/components/document` | The unfolding lesson, and Ask Twig |
| `src/components/lesson` | The older eight-step lesson, still used for papers and for lessons saved before: `store.ts` holds the open lesson, forks and progress |
| `src/components/art` | Pixel landscape and mascot, both drawn in code |
| `src/data/cache-lesson.json` | The lesson at `/demo` |
| `src/data/demo.json`, `public/demo` | The older demo lesson and its recorded voice. No page shows it now |
| `supabase/migrations` | Tables and access rules |

## Limits to know about

- Claude runs on the account signed in on this machine, so everyone who uses the app spends that account's usage. The server listens only on this machine. For a public launch, move `claude()` in `src/server/ai.ts` to the Claude API.
- Buttons and headings are in English. Lesson content is translated.
- Reviews appear when the app is opened. There are no reminders.
- A saved voice lives in the Sarvam account behind `SARVAM_API_KEY`, which holds 50 voices on the starter plan. It is deleted when the learner deletes it, deletes the account, or signs out as a guest. A guest who only clears the browser leaves a voice behind, named `forklore-<user id>`.
