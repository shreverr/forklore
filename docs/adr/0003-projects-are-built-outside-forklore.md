# Projects are built outside Forklore, in a place the learner chooses

Where a project should be built depends on the project: fine-tuning suits a cloud GPU notebook, a full-stack app suits the learner's own machine. Forklore does not run project code. It recommends one workspace for the goal, the learner confirms or picks another, and the lessons are planned for that choice.

## Considered Options

- **Run small Python inside the lesson, and open a notebook for GPU work.** Quicker first result, but it fits only some projects and adds a code runner to maintain.
- **A cloud workspace run by Forklore.** Smoothest for the learner, but we would pay for every learner's computing.

## Consequences

- The workspace is settled before the course is planned. Changing it later means planning the unfinished lessons again.
- Forklore cannot see the project, so lessons ask the learner to bring back results, such as an output or an error, and build on them.
- The first lesson must keep setup small, or the learner loses the early win.
- Learners keep API keys and passwords in their own workspace and never enter them in Forklore.
