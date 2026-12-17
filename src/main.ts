import * as core from '@actions/core';
import * as glob from '@actions/glob';
import * as github from '@actions/github';
import path from 'node:path';
import { detectFramework, discoverTestCandidates, isFramework, recommendedGlob } from './detector';
import {
  downloadTimingArtifact,
  loadTimingData,
  mergeTimingData,
  saveTimingData,
  uploadTimingArtifact,
} from './history';
import { splitTests } from './splitter';
function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new Error(`${name} must be a positive integer`);
  return parsed;
}
function parsePatterns(value: string): string[] {
  return value
    .split(',')
    .map(pattern => pattern.trim())
    .filter(Boolean);
}
export async function main(): Promise<void> {
  try {
    const root = process.env.GITHUB_WORKSPACE ?? process.cwd();
    const cacheKey = core.getInput('cache-key');
    if (cacheKey)
      core.debug('Caller-managed cache key configured; timing artifacts use timing-artifact-name.');
    const frameworkInput = core.getInput('test-framework') || 'auto';
    const detected = detectFramework(root, discoverTestCandidates(root));
    if (frameworkInput !== 'auto' && !isFramework(frameworkInput))
      throw new Error(`Unsupported test-framework: ${frameworkInput}`);
    const framework = frameworkInput === 'auto' ? detected.framework : frameworkInput;
    const pattern = core.getInput('test-glob') || recommendedGlob(framework);
    const globber = await glob.create(path.resolve(root, pattern), { implicitDescendants: false });
    const files = (await globber.glob())
      .map(file => path.relative(root, file).split(path.sep).join('/'))
      .sort();
    if (files.length === 0 && core.getBooleanInput('fail-fast'))
      throw new Error(`No test files matched glob: ${pattern}`);
    if (files.length === 0) core.warning(`No test files matched glob: ${pattern}`);
    const runnerCount = parsePositiveInteger(core.getInput('runner-count') || '2', 'runner-count');
    const minDurationMs = Number(core.getInput('min-duration-ms') || '1000');
    const maxDurationMs = Number(core.getInput('max-duration-ms') || '600000');
    if (!Number.isFinite(minDurationMs) || !Number.isFinite(maxDurationMs))
      throw new Error('Duration inputs must be finite numbers');
    const historyPath = path.resolve(
      root,
      core.getInput('historical-data-path') || '.github/test-timings.json'
    );
    const localHistory = await loadTimingData(historyPath);
    const token = core.getInput('github-token') || process.env.GITHUB_TOKEN || '';
    const artifactHistory = token
      ? await downloadTimingArtifact(
          github.getOctokit(token),
          core.getInput('timing-artifact-name') || 'smart-test-splitter-timings',
          token
        )
      : {};
    const timings = { ...artifactHistory, ...localHistory };
    const plan = splitTests(files, {
      runnerCount,
      framework,
      timings,
      flakyFiles: parsePatterns(core.getInput('flaky-tests')),
      minDurationMs,
      maxDurationMs,
    });
    const matrix = {
      include: plan.runners.map(runner => ({
        runner: runner.index,
        tests: runner.files,
        flaky: runner.flaky,
      })),
    };
    core.setOutput('matrix', JSON.stringify(matrix));
    core.setOutput('runner-tests', JSON.stringify(plan.runners.map(runner => runner.files)));
    core.setOutput('runner-count', String(plan.runners.length));
    core.setOutput('total-estimated-duration-ms', String(plan.totalEstimatedDurationMs));
    core.setOutput('max-runner-duration-ms', String(plan.maxRunnerDurationMs));
    core.setOutput('timing-data-path', historyPath);
    core.info(
      `Detected ${framework} (${detected.confidence} confidence); matched ${files.length} files across ${plan.runners.length} runners.`
    );
    const observationsPath = core.getInput('new-timing-data-path');
    const observations = observationsPath
      ? await loadTimingData(path.resolve(root, observationsPath))
      : {};
    const updatedHistory = mergeTimingData(timings, observations);
    await saveTimingData(historyPath, updatedHistory);
    if (core.getBooleanInput('upload-timing-artifact'))
      await uploadTimingArtifact(
        historyPath,
        core.getInput('timing-artifact-name') || 'smart-test-splitter-timings'
      );
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}
if (require.main === module) void main();
