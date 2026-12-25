# Claude writes each interactive, guided by a skill

Every lesson needs visuals the learner can play with, across any AI or technical topic. We decided that Claude writes the code of each interactive for its lesson, guided by a skill kept in this repository, because Claude builds interactions well and a fixed set would limit which ideas we can show.

## Considered Options

- **A built library of about ten interactives that the AI configures.** More polished and predictable, but it only covers what we build.
- **Handmade courses.** Closest to Brilliant's quality, but slow to make, and it loses starting from the learner's own goal.
- **A library, with AI code where nothing fits.** Two systems to maintain.

## Consequences

- Generated code is untrusted: a learner's goal or uploaded paper can influence it. It must run isolated from the app, with no access to the learner's session or the network.
- Consistency of look, behaviour and accessibility rests on the skill, so the skill is part of the product and changes to it need testing.
- Each interactive needs an automatic check before a learner sees it, as lesson text already has.
- The text inside an interactive must be separable from its code, so it can be shown in the learner's language.
