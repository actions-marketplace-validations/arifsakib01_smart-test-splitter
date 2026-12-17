# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-XX-XX

### Added
- Initial release of smart-test-splitter
- Core GitHub Action with TypeScript implementation
- Support for Jest, Vitest, Playwright, Cypress, pytest, Go test, Cargo test
- Auto-detection of test framework
- Historical timing data support with EMA smoothing
- Greedy bin-packing (LPT algorithm) for optimal test distribution
- Flaky test isolation on dedicated runner
- CLI for local development and debugging
- Comprehensive test suite
- Example workflows for common CI patterns
- ROI calculator in action logs

### Features
- Duration-aware test splitting (not just file count)
- Zero-config for common setups
- Cache timing data across runs via GitHub Actions artifacts
- Per-runner matrix output for `strategy.matrix` consumption
- Dry-run mode for local debugging
- Configurable min/max duration bounds
- Cache key generation for timing data