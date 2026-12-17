import fs from 'node:fs';
import path from 'node:path';
import { minimatch } from 'minimatch';
import type { Framework } from './detector';
export interface TimingEntry {
  durationMs: number;
  samples?: number;
}
export type TimingData = Record<string, TimingEntry>;
export interface SplitOptions {
  runnerCount: number;
  framework: Framework;
  timings?: TimingData;
  flakyFiles?: string[];
  minDurationMs?: number;
  maxDurationMs?: number;
}
export interface RunnerPlan {
  index: number;
  files: string[];
  estimatedDurationMs: number;
  flaky: boolean;
}
export interface SplitResult {
  runners: RunnerPlan[];
  totalEstimatedDurationMs: number;
  maxRunnerDurationMs: number;
}
const MULTIPLIERS: Record<Framework, number> = {
  jest: 1,
  vitest: 0.9,
  playwright: 2.5,
  cypress: 2.2,
  pytest: 1.1,
  'go-test': 0.8,
  'cargo-test': 1.2,
};
export function estimateDuration(
  file: string,
  framework: Framework,
  timings: TimingData = {},
  minDurationMs = 1000,
  maxDurationMs = 600000
): number {
  const history =
    timings[file] ?? timings[path.normalize(file)] ?? timings[file.replace(/\\/g, '/')];
  if (history && Number.isFinite(history.durationMs) && history.durationMs > 0)
    return Math.max(minDurationMs, Math.min(maxDurationMs, history.durationMs));
  let bytes = 0;
  let imports = 0;
  try {
    const content = fs.readFileSync(file, 'utf8');
    bytes = Buffer.byteLength(content, 'utf8');
    imports = (content.match(/^\s*(?:import\s|const\s+.+?\s*=\s*require\s*\(|from\s+['"])/gm) ?? [])
      .length;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    bytes = 0;
  }
  return Math.max(
    minDurationMs,
    Math.min(
      maxDurationMs,
      Math.round((500 + bytes / 120 + imports * 100) * MULTIPLIERS[framework])
    )
  );
}
function matchesGlob(file: string, pattern: string): boolean {
  return minimatch(file.split(String.fromCharCode(92)).join('/'), pattern, { dot: true });
}
export function splitTests(files: string[], options: SplitOptions): SplitResult {
  if (!Number.isInteger(options.runnerCount) || options.runnerCount < 1)
    throw new Error('runnerCount must be a positive integer');
  const min = options.minDurationMs ?? 1000;
  const max = options.maxDurationMs ?? 600000;
  if (min < 0 || max < min)
    throw new Error('Duration bounds must satisfy 0 <= minDurationMs <= maxDurationMs');
  const uniqueFiles = [...new Set(files)].sort();
  const patterns = options.flakyFiles ?? [];
  const flaky = uniqueFiles.filter(file => patterns.some(pattern => matchesGlob(file, pattern)));
  const stable = uniqueFiles.filter(file => !flaky.includes(file));
  const bins: RunnerPlan[] = Array.from({ length: options.runnerCount }, (_, index) => ({
    index,
    files: [],
    estimatedDurationMs: 0,
    flaky: false,
  }));
  const ordered = stable
    .map(file => ({
      file,
      duration: estimateDuration(file, options.framework, options.timings, min, max),
    }))
    .sort((a, b) => b.duration - a.duration || a.file.localeCompare(b.file));
  for (const test of ordered) {
    const runner = bins.reduce((lightest, current) =>
      current.estimatedDurationMs < lightest.estimatedDurationMs ? current : lightest
    );
    runner.files.push(test.file);
    runner.estimatedDurationMs += test.duration;
  }
  if (flaky.length > 0) {
    const flakyRunner: RunnerPlan = {
      index: bins.length,
      files: flaky,
      estimatedDurationMs: 0,
      flaky: true,
    };
    for (const file of flaky)
      flakyRunner.estimatedDurationMs +=
        estimateDuration(file, options.framework, options.timings, min, max) * 3;
    bins.push(flakyRunner);
  }
  return {
    runners: bins,
    totalEstimatedDurationMs: bins.reduce((sum, runner) => sum + runner.estimatedDurationMs, 0),
    maxRunnerDurationMs: Math.max(0, ...bins.map(runner => runner.estimatedDurationMs)),
  };
}
