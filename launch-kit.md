# Launch kit

Replace `OWNER/REPOSITORY` and links with the actual published repository. The copy below describes the current open-source implementation; avoid implying hosted features exist.

## Twitter / X thread

1. Test suites get slower, and splitting by file count often leaves one runner doing all the work.
2. Smart Test Splitter plans shards by estimated runtime using Longest Processing Time bin packing.
3. It detects Jest, Vitest, Playwright, Cypress, pytest, Go, and Cargo projects, and accepts timing history JSON.
4. Mark flaky files to isolate them on a separate runner with a conservative 3× estimate.
5. Try it locally with `npm run cli -- split --runners 4 --dry-run`.
6. It is MIT-licensed and open source: https://github.com/OWNER/REPOSITORY

## LinkedIn post

We built Smart Test Splitter to make parallel CI test runs more balanced. It uses longest-processing-time bin packing, can consume smoothed historical timings, and provides a local CLI for previewing a shard plan before wiring it into GitHub Actions. It supports popular JavaScript, Python, Go, and Rust test frameworks. The project is MIT-licensed and available at https://github.com/OWNER/REPOSITORY. Results depend on test timing quality and workflow setup; we welcome feedback and contributions.

## Reddit copy

**Title:** I made an open-source GitHub Action to split tests by runtime instead of file count

I put together Smart Test Splitter. It detects common test frameworks, builds an LPT-balanced matrix, can read JSON timing history, and has a dry-run CLI for debugging. It is MIT licensed. It does not execute the tests itself; your workflow runs the generated shards. Curious what timing reporters/frameworks you'd want to see supported next: https://github.com/OWNER/REPOSITORY

## Product Hunt blurb

**Tagline:** Balance test files across parallel CI runners

**Description:** Smart Test Splitter is an MIT-licensed GitHub Action and CLI that plans runtime-aware test shards with LPT bin packing, optional timing history, and flaky-test isolation. It generates a matrix for your workflow; it does not run tests or provide a hosted dashboard.

## Cold email template

Subject: Runtime-balanced test shards for your GitHub Actions workflow

Hi {{name}},

I built Smart Test Splitter, a small open-source action that plans test shards by estimated runtime rather than file count. It supports historical timing JSON, common test frameworks, and a local dry-run CLI. Your workflow remains in control of running each shard.

If uneven CI shards are a pain point, would you be open to trying it and sharing feedback? Source: https://github.com/OWNER/REPOSITORY

Best,
{{sender}}

## Launch checklist

- [ ] Replace all `OWNER/REPOSITORY` references.
- [ ] Run tests, lint, and build on Node.js 20.
- [ ] Confirm `dist/index.js` is generated and included in release commits.
- [ ] Verify Action permissions and artifact retention/access expectations.
- [ ] Create and test a release tag and GitHub Release.
- [ ] Review marketing claims; keep conceptual pricing and demo testimonials clearly labeled.
- [ ] Add real usage screenshots and user quotes only with permission.
- [ ] Publish Marketplace listing details from the repository's GitHub Actions page.
