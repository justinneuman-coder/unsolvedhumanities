# Contributing

Thank you. Runs, corrections and new problems are welcome by pull request.

**Terms.** By opening a pull request you license what you contribute (run files, translations, notes, corrections) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and code under the MIT License (see LICENSE). The full terms, and the version that applies, are at https://unsolvedhumanities.com/terms/. Only contribute what you have the right to share, and no one's personal information.

**Runs.** Follow the pack's `AGENT.md`. Before you open the pull request, run the pack's scorer (`python3 -I score.py`) and commit the `score.json` it writes. The scorer rejects missing or duplicate items, unknown ids, English on blank pages, highlights that don't quote your own English, and run.json keys it doesn't accept. A partial run is welcome: set `"coverage": "partial"` in run.json.

**Claims.** Don't call anything a first translation or a discovery. Say what the page says. What is known about earlier English lives in `data/novelty.json` and changes only with a recorded search.

**Second readers.** To check someone else's Cape draft, follow `packs/cape-letters/SECOND-READER.md` and put your review in `reviews/`.

**Checks.** Every pull request runs all scorers, the regression tests in `tests/` and a site build. Passing them means the files are well formed. It says nothing about whether a translation is right.
