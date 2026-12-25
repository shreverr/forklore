# Forklore redesign brief

Status: agreed on 2026-12-25. The skill, sample interactives and one sample lesson (`docs/samples/cache-lesson.html`) are written, and the lesson is at `/demo`. New courses now get lessons like it, written by the app, and every page has the bright look. Papers keep the older eight-step lesson for now. Phase 2 has not started. First review: interactives shown without a lesson left the learner guessing, so each one now names what is on screen, shows its rule before the first try, and explains right answers as well as wrong ones. Words in this brief are defined in [CONTEXT.md](../CONTEXT.md), and the reasons behind the big decisions are in [docs/adr](adr/).

## What we are making

Forklore helps engineers in India learn AI and technical topics by building something real. A learner says what they want to be able to do. Forklore interviews them, plans a course around one project, and teaches each idea through a document they can play with.

## What we agreed

**Lesson**
- One document mixing text, interactives, short videos and quizzes, in the order the idea needs. The eight tabs go.
- It unfolds: trying a block, right or wrong, opens the next. The learner can always skip ahead. A finished lesson stays fully open.
- Claude writes each interactive for its lesson, guided by a skill.

**Twig**
- Help comes in steps: respond to the learner's actual attempt, then hint inside the visual, then demonstrate and offer a similar one to try.
- Twig offers a fork when an earlier idea is missing.
- Learners can ask about any word or any part of a visual, in place.

**Interview and plan**
- The interview asks one question at a time, each with a suggested answer, until the plan is clear or the learner says it is enough.
- Forklore recommends a workspace, and the learner chooses. Projects are never built inside Forklore. Lessons are planned for the chosen workspace.
- The project works in a tiny form from the first lesson, and each lesson improves it.
- There is no cap on topics or lessons. Plan quality comes before a fast start.

**Look**
- Bright and playful: light, rounded, with colour that carries meaning. White page, soft lavender surfaces, and a few big solid pieces in coral, green, purple and amber. Light text, almost no outlines, Twig as the guide. The exact values are in the skill's `frame.html`. This replaces the app's current dark pixel look.

**Quality of life**
- Resume exactly, simpler or deeper on any block, five-minute review, project timeline with a page to share, and streaks that allow days off.
- Not now: cheat sheets, keyboard shortcuts, reminders.

## Assumptions to correct if wrong

These were proposed during the interview and not objected to, or follow from what was agreed.

- Never more than two short paragraphs in a row before something to do.
- Videos last under a minute, use the current narrated drawings, and appear only where motion helps.
- Every lesson in a plan shows why it is there, and is cut if the goal does not need it.
- A plan is researched, drafted, reviewed separately, fixed, and approved by the learner before any lesson is written. The rest is checked again as the learner progresses, and changes are explained.
- Long plans are grouped into milestones.
- An idea counts as known only when the learner has shown it.
- Dark mode stays as an option, and pixel art is kept for Twig alone.
- Learners never enter API keys in Forklore. They bring back outputs and errors instead.

## Phase 1: one great lesson

The rest of the app keeps working as it does today. Only `/demo` changes.

1. **Write the skill.** It says what every interactive must do:
   - have a goal, and know when it is reached
   - report each attempt, so Twig can respond to it
   - show a hint, and demonstrate its own solution
   - keep its words apart from its code, for translation
   - work by touch and keyboard, at phone width, and with reduced motion
   - use the shared colours
2. **Run interactives safely.** Each one runs in an isolated frame with no access to the learner's session or the network. A check opens it and runs its demonstration to confirm the goal can be reached. One that fails is written again.
3. **Write lessons in parts.** Outline first, then each block, instead of one request for everything. The answer checks that exist today stay.
4. **Build the unfolding page,** with Twig's help steps and the bright look.
5. **Make the cache lesson** at `/demo` (it was going to be LoRA, but the first lesson should be one the reviewer can judge) with the skill. When something is poor, fix the skill and not the lesson. **Stop for review.**
6. **Test the skill fairly.** Make one lesson on embeddings and one on CI/CD with no hand edits. Record how many interactives pass the check first time, and how long each lesson takes to write.

**Phase 1 succeeds if** you would choose to learn from all three lessons, every interactive in them can be solved, and the wait is short enough to live with. If not, we revisit ADR 0001 before building more.

## Later phases

2. **Interview and plan:** interview, workspace, project-first plans, and the new lesson for every course, with exact resume and simpler or deeper.
3. **Coming back:** home page, five-minute review, project timeline and streaks.

## To settle later

- What happens to courses and lessons saved in the old format. Nothing is deleted without asking.
- How research papers fit the new lesson and the project-first plan.
- What to do with goals outside AI and technical topics.
- The daily limit of 8 lessons per learner, which works against long courses.
- Moving from the Claude command line to the Claude API, which a public launch needs.
