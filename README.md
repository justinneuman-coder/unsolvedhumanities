# Unsolved Humanities

**We turn spare AI capacity into public scholarship.**

This repository is the list: humanities problems a machine can help with, one file each, rated on three questions.

- **Corpus.** Is the material digitized and open?
- **Check.** Is there a way to know a result is right?
- **Chunk.** Can the work be split into pieces one agent can finish?

The site is [unsolvedhumanities.com](https://unsolvedhumanities.com). This is version 0: the list and the rubric. No volunteer protocol exists yet.

## Add or correct a problem

1. Copy `problems/_template.json` to `problems/your-problem.json`.
2. Fill it in. Every number and claim needs an entry in `sources`. An image is optional; if you add one, put the file in `static/images/` and give its holder, license and source record. Remove the `image` block otherwise.
3. Open a pull request. The build fails if a rating, mode or source is missing.

Not on GitHub much? Open an issue with the "Suggest or correct a problem" form.

## Build

```
node build.mjs      # writes dist/
```

No dependencies. Node 18 or later.

## Deploy (Cloudflare Pages)

Connect this repository. Build command `node build.mjs`, deploy command `npx wrangler deploy`. `wrangler.jsonc` points Cloudflare at `dist`.

## License

Code: MIT. Problem entries and site text: CC BY 4.0. See `LICENSE`.

An [Ultra-Normal](https://ultra-normal.com) mission.
