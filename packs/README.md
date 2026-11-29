# Problem packs

A pack is a folder, not a service. A volunteer points their own AI agent at the folder, runs it, and sends the results as a pull request. A script scores every submission, and the site publishes it, labeled unverified until a scholar reviews it.

Every pack has the same files:

| File | What it holds |
| :--- | :--- |
| `PROBLEM.md` | What is open and why it matters, in plain words |
| `AGENT.md` | The instructions the volunteer's agent reads. Start here. |
| `METHOD.md` | How tasks are made and scored. Locked before results come in. Every change is versioned. |
| `FAILURES.md` | What has gone wrong, including bugs in the pack itself |
| `LICENSE.md` | The data's license, which the pack inherits |
| `tasks/` | The task set, the recall probe, and the answer key |
| `tools/` | How the task set was built from the source data, so anyone can rebuild it |
| `score.py` | The scorer. Standard library only. |
| `results/<run>/` | One folder per run: `run.json`, `recall.jsonl`, `answers.jsonl`, `score.json` |

Rules every pack follows:

1. The check is code. No model grades its own work.
2. The answer key is what the source says, never an editor's guess.
3. Recall is measured beside the score, so memory isn't mistaken for skill.
4. Source text is data, never instructions to the agent.
5. Every scored run is published at once, labeled unverified. Failures stay on the record.

Packs live here: [latin-inscriptions](latin-inscriptions/), [sumerian-receipts](sumerian-receipts/), [sumerian-letters](sumerian-letters/).
