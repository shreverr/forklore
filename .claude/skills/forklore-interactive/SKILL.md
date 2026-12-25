---
name: forklore-interactive
description: Design and write one interactive for a Forklore lesson, a playable visual where the learner works out an idea by manipulating it. Use when a lesson needs an interactive, or when creating, fixing or reviewing one.
---

# Forklore interactive

You make one playable visual that lets an engineer discover one idea with their hands. Reading about the idea comes after. If a learner could finish it without understanding anything, it has failed, however good it looks.

You write the drawing and its rules. Forklore's frame (`frame.html`, beside this file) supplies the goal line, Twig the guide, the buttons and the styling.

## 1. Design before you code

Settle these four things first.

1. **The insight.** One sentence the learner should be able to say afterwards. "A bigger step gets there faster, until it overshoots."
2. **The wrong idea most people start with.** The interactive must let them act on it and see it fail.
3. **The object.** What is the thing itself: a table, a ball on a curve, a queue, words in space? Draw that thing and let the learner handle it directly. Do not draw a chart about it.
4. **The goal.** Something to achieve or build that needs the insight.

### Nobody should have to guess

The learner may know nothing about this topic beyond the lesson text above the interactive. If they do not know what they are looking at, they will drag things at random until something turns green. Before the first touch, the screen must answer four questions:

- **What is this?** Name every object in the drawing with its real name: "Server C", "a key", "limit: 6 keys". Never a bare letter, colour or dashed line that the learner has to decode.
- **What is wrong?** Start from a visible problem in the real world of the lesson. "Server C is overloaded."
- **What can I do?** One obvious thing to handle in the first round.
- **What is the rule?** If the drawing follows a rule, show it once in `intro()`: move one item slowly, from start to end, while Twig says the rule in plain words. A learner cannot reason with a rule they have not seen. Keep it under 6 seconds, and return straight away in later rounds unless the rule changed.

Bring in one new thing per round. A second control, a second rule or a twist belongs in a later round, with its own opening line. If the idea needs three new things, it needs more than one interactive: teach the first only.

### A goal must not fall to wiggling

The most common failure is a slider beside a live number with the goal "get it under 100". The learner drags until it turns green and learns nothing. Prevent it in one of these ways:

- **Commit, then see.** The learner sets something up, presses Check, and only then watches the result play out.
- **Two pulls.** Two needs conflict, so an extreme never works and the learner has to reason about the balance.
- **Build it.** The learner assembles or places parts, and there are many wrong arrangements.
- **Predict.** The learner marks where something will land before it moves.
- **Repair.** Something is broken for a reason. The learner finds the cause and fixes it.

Do not say whether the goal is met before Check. Do not label the answer, mark the target setting, or start near it.

### Show the effect, hide only the verdict

Touching anything must change the picture at once, so the learner can find the rule by playing. When they build something, show what they have built so far, live, beside what is wanted. The one exception is a single control whose effect gives the game away: there, play the result only after Check.

### A picture, not a spreadsheet

Show amounts as size, colour strength, position or count of things. The learner should judge by looking and never need arithmetic. Print a number only when that number is the point, such as a cost to keep down, and then only one or two of them. If your design is a grid of digits, a table of values or a form, find the picture underneath and draw that.

### Keep it small

One idea, one drawing, one or two things to handle. It should take a minute or two. Remove every label, number and control that does not help with the goal.

### Say what went wrong

`check()` looks at what the learner did and names that mistake, for example "It moved the right way but ran out of steps", and never "Not quite, try again". Tell apart at least two different mistakes. Describe what happened and leave the learner to work out why. Never give the answer.

A correct answer needs an explanation just as much, because it may have been luck. When solved, `say` states the cause using what the learner did: "The new server took the 5 keys just before it. They used to travel on to Server C." Write one for each round.

## 2. What you return

- `design`: the four decisions from section 1, and why wiggling cannot reach the goal, in a few sentences. Write this first.
- `words`: every piece of text a person reads or hears, by key, in English. Forklore translates them, so nothing readable may be written in the code. That includes names inside your own data: write `{ id: 'couch' }` in a round and draw `F.t('couch')`, with "couch" in `words`. Fill in values with `{name}`.
- `code`: plain JavaScript that calls `F.define({...})` once. No HTML, imports, network, storage, timers of your own, or `<style>`.

Required words: `goal` (up to 18 words: the problem, then what to achieve, in the real terms of the lesson, and never how), `start` (Twig's opening line, up to 40 words in short sentences: what the objects are, and the one thing to try first), `start2` and, with three rounds, `start3` (up to 30 words: what changed, and what any new thing on screen is, without saying what to do about it), `showing` (said while any round is demonstrated, so it must fit all of them; `intro` needs words of its own), `done` (one sentence naming the insight). The values of the current round can be used in `goal` and the opening lines.

Write short, plain sentences to "you". No exclamation marks, no praise beyond a word, no emoji.

## 3. F.define

```js
F.define({
  rounds: [{...}, {...}],  // 2 or 3 settings, played in order. The first is easy and teaches the controls. The next breaks the answer that just worked, so the insight is needed
  start(round) {},         // draw into F.stage, which is empty, and reset your variables
  async intro(round) {},   // optional, plays when a round opens: shows the rule by moving one item slowly. Ends back at the unsolved start
  state() {},              // a small plain object describing what the learner has set up
  check() {},              // { solved, say }: judges the current set-up. Changes nothing. say is F.t(...)
  async play() {},         // optional: runs the set-up when Check is pressed, before check() is read. Under 5 seconds: it replays on every try
  hint(n) {},              // n is 0 or 1. Glow the part that matters and return F.t(...). 0 points, 1 explains the method. Neither gives the answer
  async demo() {},         // moves the same controls to a solved state, step by step, so the learner can follow
});
```

Every round must start unsolved, and `demo()` must reach a solved state in every round. A check runs both before any learner sees your work.

## 4. Tools

| Call | Does |
| --- | --- |
| `F.svg(height, label)` | Adds a drawing 360 units wide and returns it |
| `F.add(parent, tag, attrs, text)` | Adds an SVG or HTML element and returns it |
| `F.drag(node, { label, x: [min, max, step], y: [min, max, step], at: { x, y }, text: p => '', move: p => {} })` | Makes an SVG node draggable by finger, mouse and arrow keys. Leave out `x` or `y` for one direction. `at` is where it starts, in the same units as the ranges. You move the node yourself in `move`. Returns `{ get, set }`; `set` also calls `move` |
| `F.tap(node, label, act)` | Makes an SVG node a button |
| `F.slider({ label: v => '', min, max, step, value, move: v => {} })` | Adds a slider below the drawing. Returns `{ get, set }` |
| `await F.tween(ms, p => {})` | Animates, with `p` from 0 to 1 |
| `await F.wait(ms)` | Pauses |
| `F.say(text)` | Twig says a line during `intro` or `demo`. Follow with a wait long enough to read it, about 350 ms a word |
| `F.glow(node, ...)` | Draws attention to nodes for a moment |
| `F.t(key, values)` | Gets words. Numbers are formatted for you |
| `F.num(n, digits)` | Formats a number |

Prefer dragging the thing itself to moving a slider next to it. Use a slider only for a quantity with no body, such as a rate.

Drawing units are the pixels of a drag: a node dragged from 40 to 300 has `x: [40, 300, 1]`. Convert to your own values in `move`.

## 5. Look

Bright and playful: light, rounded and colour-led, close to Brilliant. Picture a white page with one soft lavender object on it, and two or three solid, bright pieces that the learner plays with. It should look like a toy, not like a dashboard, a form or a technical diagram.

- **Few, big shapes.** The drawing fills its width. Make the main pieces as large as they can be. If there are many small things, draw them as plain coloured dots or blocks, without a border or a word on each.
- **Filled, not outlined.** Pieces are solid colour with no stroke. The quiet object behind them is `var(--wash)`, with a thin `var(--line)` edge if it needs one. No boxes inside boxes, dashed borders, black shapes, shadows or gradients. Something missing or gone is a pale hole in `var(--wash)`, or a faded piece.
- **Round.** Corners of 10 to 16 on large shapes and 5 to 8 on small ones, with round line ends.
- **Colours:** `var(--b)` coral, `var(--c)` green, `var(--a)` purple, `var(--d)` amber. Each has a pale `-wash` for areas and a dark `-ink` for text on that wash. Also `--ink`, `--soft` for quiet text, `--line`, `--wash`, `--paper`. Use only these. Set text colour with `style="fill:var(--soft)"`.
- **A colour is a meaning.** Give each important thing one colour and keep it everywhere. If the brief gives colours used earlier in the lesson, keep those too. Coral goes first, to the thing the learner handles or the thing in trouble. Never use colour alone: add a label or shape.
- **Light words.** Weight 400, or 500 for a name. Never bolder. Each word appears once: name a row at its start and not on every piece in it. Text on a strong colour is `var(--paper)`, at least 18 units and weight 500. Smaller text goes beside the shape.
- **One number may be big.** If a number matters, show that one at 22 units and weight 500, with a quiet line of words under it.
- Things that can be moved or pressed look it: a strong colour, at least 40 units across to touch, with a grip or handle if they are dragged. A choice not yet made is `var(--wash)` with `var(--ink)` text, and the chosen one is `var(--go)` with `var(--paper)` text. A button inside the drawing is coral with `var(--paper)` text at 18 units.
- Text in the drawing is 13 units or larger, short, and outside busy areas. Nothing overlaps or leaves the drawing at any setting, extremes included. Work out positions with arithmetic; do not guess.
- Translated words can be 40% longer than English. Leave room for that. Text that is centred near an edge runs out of the drawing: 13-unit text is about 7 units wide per letter, so work out where it starts and ends.
- Drawings are 200 to 340 units high, so the goal, drawing and buttons fit on a phone.
- Movement shows cause and effect. Nothing moves for decoration.

## 6. A complete example

For the idea "a bigger learning step is faster until it overshoots".

```json
{
  "goal": "Reach the bottom of the valley in five steps",
  "start": "The ball rolls downhill, a bit at a time. How big should each step be?",
  "start2": "This valley is steeper. Does the same step still work?",
  "showing": "Watch what this step size does.",
  "done": "The best step depends on how steep the valley is, so it has to be tuned.",
  "step": "Step size: {v}",
  "drawing": "A ball on the side of a valley",
  "slow": "It went the right way but ran out of steps.",
  "bounce": "It kept jumping from one side to the other.",
  "away": "Each jump landed higher than the last.",
  "yes": "Right. Big enough to arrive, small enough not to leap over.",
  "hint0": "Look at the first jump. Does it stop before the bottom or land past it?",
  "hint1": "Steep ground makes each jump longer. Pick a size where the first jump lands close to the bottom."
}
```

```js
let r, x, ball, trail, size;
const X = v => 180 + Math.max(-4.4, Math.min(4.4, v)) * 38;
const Y = v => 190 - Math.min(165, r.steep * v * v * 9);
const place = v => { ball.setAttribute('cx', X(v)); ball.setAttribute('cy', Y(v) - 12); };
const reset = () => { x = r.from; trail.replaceChildren(); place(x); };
F.define({
  rounds: [{ steep: 1, from: -4 }, { steep: 2, from: -3 }],
  start(round) {
    r = round;
    const s = F.svg(215, F.t('drawing'));
    const pts = Array.from({ length: 89 }, (_, i) => -4.4 + i / 10).map(v => `${X(v)},${Y(v)}`).join(' ');
    F.add(s, 'polygon', { points: `${X(-4.4)},210 ${pts} ${X(4.4)},210`, fill: 'var(--a-wash)' });
    trail = F.add(s, 'g');
    ball = F.add(s, 'circle', { r: 12, fill: 'var(--b)' });
    size = F.slider({ label: v => F.t('step', { v }), min: 0.05, max: 1.2, step: 0.05, value: 0.05, move: reset });
    reset();
  },
  state: () => ({ stepSize: size.get(), endedAt: x }),
  check() {
    const k = 1 - 2 * r.steep * size.get(), end = Math.abs(r.from * k ** 5);
    return { solved: end < 0.3, say: F.t(end < 0.3 ? 'yes' : k > 0 ? 'slow' : k > -1 ? 'bounce' : 'away') };
  },
  async play() {
    reset();
    for (let i = 0; i < 5; i++) {
      const from = x, to = x * (1 - 2 * r.steep * size.get());
      F.add(trail, 'circle', { cx: X(from), cy: Y(from) - 12, r: 5, fill: 'var(--b)', opacity: 0.35 });
      await F.tween(420, p => place(from + (to - from) * p));
      x = to;
    }
  },
  hint(n) { F.glow(n ? size.node : ball); return F.t(`hint${n}`); },
  async demo() {
    const from = size.get(), to = 0.4 / r.steep;
    await F.tween(900, p => size.set(from + (to - from) * p));
  },
});
```

Why it works: the learner commits before seeing the result, both extremes fail in different ways, and the second valley breaks the setting that worked in the first.

## 7. Before you answer

Go through these and fix what fails.

- Can it be solved by dragging to an end or trying values without thinking? Then change the goal.
- Read only what is on the screen when it opens, as someone new to the topic. Do you know what each thing is, what is wrong, and what to do first? Is anything a bare letter or an unexplained line?
- If someone got it right by luck, would the reply teach them why?
- Does the learner have to do arithmetic or read digits? Then draw it instead.
- Is each statement and number true, including the ones only seen at extreme settings?
- Is every round unsolved at the start and solved by `demo()`? Work through the arithmetic for each.
- Does every key used in the code exist in `words`, and is there no readable text in the code?
- Does anything overlap or leave the drawing at the smallest and largest settings?
- Does each mistake get its own reply?
- Squint at the drawing. Do two or three big bright pieces stand out on a calm page, or is it a grid of small outlined boxes? If it is a grid, merge, enlarge and remove.
