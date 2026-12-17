# Smart Test Splitter

[![Test](https://github.com/arifsakib01/smart-test-splitter/actions/workflows/test.yml/badge.svg)](https://github.com/arifsakib01/smart-test-splitter/actions/workflows/test.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Balance test files across parallel CI runners using timing history and the Longest Processing Time (LPT) algorithm.** Smart Test Splitter is an open-source GitHub Action and local planning CLI. It emits a GitHub Actions matrix so your workflow can run shards in parallel.

## Features

| Feature             | Details                                                            |
| ------------------- | ------------------------------------------------------------------ |
| Framework detection | Jest, Vitest, Playwright, Cypress, pytest, Go test, and Cargo test |
| Balanced shards     | LPT greedy bin packing by estimated time, not file count           |
| Timing history      | JSON timing store with exponential moving average (alpha 0.3)      |
| Flaky isolation     | Optional separate extra runner, with estimates weighted 3x         |
| Portable            | GitHub Action and local planning CLI                               |
| Transparent         | JSON outputs, dry-run planning, and customizable file glob         |

## Quick setup (about 30 seconds)

```yaml
name: Tests
on: [push, pull_request]
permissions:
  contents: read
  actions: read
jobs:
  plan:
    runs-on: ubuntu-latest
    outputs:
      matrix: ${{ steps.split.outputs.matrix }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - id: split
        uses: arifsakib01/smart-test-splitter@v1.0.0
        with:
          runner-count: 4
          test-framework: auto
          github-token: ${{ secrets.GITHUB_TOKEN }}
  test:
    needs: plan
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix: ${{ fromJSON(needs.plan.outputs.matrix) }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx jest --runInBand ${{ join(matrix.tests, ' ') }}
```

Choose the runner command that matches your framework; Go and Cargo generally run package-level suites rather than individual test files, so they may need a project-specific command.

## Inputs and outputs

| Input                    | Default                       | Description                                                             |
| ------------------------ | ----------------------------- | ----------------------------------------------------------------------- |
| `test-glob`              | detected                      | Glob for test files                                                     |
| `runner-count`           | `2`                           | Positive count of regular runners                                       |
| `historical-data-path`   | `.github/test-timings.json`   | Local JSON timing history                                               |
| `fail-fast`              | `true`                        | Fail if the glob matches no files; invalid inputs always fail           |
| `test-framework`         | `auto`                        | Framework override                                                      |
| `flaky-tests`            | empty                         | Comma-separated file paths/globs; these run on a separate extra runner  |
| `min-duration-ms`        | `1000`                        | Minimum fallback estimate                                               |
| `max-duration-ms`        | `600000`                      | Maximum estimate                                                        |
| `cache-key`              | empty                         | Optional label reserved for caller-managed caching                      |
| `upload-timing-artifact` | `true`                        | Save timing history as a workflow artifact                              |
| `timing-artifact-name`   | `smart-test-splitter-timings` | Artifact name for history                                               |
| `github-token`           | empty                         | Token with `actions: read` for previous-run artifact lookup             |
| `new-timing-data-path`   | empty                         | JSON file of actual reporter measurements, merged into history with EMA |

Outputs: `matrix` (object with `include` array), `runner-tests` (array), `runner-count`, `total-estimated-duration-ms`, `max-runner-duration-ms`, and `timing-data-path`.

## Local CLI

```sh
npm install
npm run cli -- split --test-glob '**/*.test.ts' --runners 4 --dry-run
npm run cli -- split --runners 4 --format json --dry-run
```

CLI options also include `--framework`, `--history`, and `--flaky-tests`. The CLI only plans shards; it does not run tests or modify timing history.

## Timing and algorithm

The splitter sorts ordinary files from longest estimated duration to shortest and repeatedly assigns the next file to the least-loaded runner. Known history is used directly, clamped to configured bounds; unseen files use a framework-weighted estimate based on source size and import count. Historical durations are merged with new measurements using `new = 0.3 × observed + 0.7 × previous`. Since the planning action runs before downstream tests, it cannot measure their execution itself; provide actual reporter results through the optional `new-timing-data-path` JSON input (shape: `{ "tests": { "tests/example.test.ts": { "durationMs": 8000 } } }`) for EMA updates. The action never treats filesystem-access time as test duration.

LPT's standard greedy approximation applies to ordinary files on identical parallel runners. When flaky files are selected, they are placed on a separate additional runner, estimated at 3× duration; that isolated runner is outside the ordinary LPT bound. Artifacts are searched in recent completed runs for the current branch; cross-repository or fork transfer depends on artifact access and token permissions.

## Illustrative pricing (not a billing offer)

| Tier | Indicative price | Intended use                                               |
| ---- | ---------------- | ---------------------------------------------------------- |
| Free | $0               | Community use and local timing file                        |
| Pro  | $19/month        | Illustrative managed-history and team insights concept     |
| Team | $49/month        | Illustrative shared dashboards and policy controls concept |

This repository is MIT-licensed software. It does not implement paid plans, accounts, hosted dashboards, or an ROI service; figures above are planning examples only.

## ROI calculator

Estimate potential savings as `(current CI minutes − balanced CI minutes) × runs per month × cost per CI minute`. Compare your slowest shard before and after splitting, using your own runner pricing and workload; results depend on setup and are not guaranteed.

## Support development

If GitHub Sponsors is enabled for my account, you can support ongoing maintenance, CI compatibility updates, and documentation at [github.com/sponsors/arifsakib01](https://github.com/sponsors/arifsakib01). Sponsorship is voluntary and does not change the MIT license or guarantee specific features or response times.

## Contributing
1. Fork the repository and create a feature branch.
2. Install Node.js 20 and run `npm ci`.
3. Run `npm test`, `npm run lint`, and `npm run build`.
4. Open a pull request describing the behavior and tests.

## License

MIT. See [LICENSE](LICENSE).
