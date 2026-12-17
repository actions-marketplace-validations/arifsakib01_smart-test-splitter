#!/usr/bin/env node
import { Command } from 'commander';
import path from 'node:path';
import { glob } from 'glob';
import { detectFramework, isFramework, recommendedGlob } from './detector';
import { loadTimingData } from './history';
import { splitTests } from './splitter';
const program = new Command();
program
  .name('smart-test-splitter')
  .description('Plan balanced test shards locally')
  .version('1.0.0');
program
  .command('split')
  .option('--test-glob <pattern>', 'test file glob')
  .option('--runners <count>', 'parallel runner count', '2')
  .option('--dry-run', 'print a plan without modifying timing data', false)
  .option(
    '--framework <framework>',
    'test framework (auto, jest, vitest, playwright, cypress, pytest, go-test, cargo-test)',
    'auto'
  )
  .option('--format <format>', 'output format: json or table', 'table')
  .option('--history <path>', 'timing history JSON', '.github/test-timings.json')
  .option('--flaky-tests <patterns>', 'comma-separated flaky test path patterns', '')
  .action(
    async (options: {
      testGlob?: string;
      runners: string;
      dryRun: boolean;
      framework: string;
      format: string;
      history: string;
      flakyTests: string;
    }) => {
      const runnerCount = Number(options.runners);
      if (!Number.isInteger(runnerCount) || runnerCount < 1)
        throw new Error('--runners must be a positive integer');
      const root = process.cwd();
      const detected = detectFramework(root);
      if (options.framework !== 'auto' && !isFramework(options.framework))
        throw new Error(`Unsupported framework: ${options.framework}`);
      const framework = options.framework === 'auto' ? detected.framework : options.framework;
      if (options.format !== 'json' && options.format !== 'table')
        throw new Error('--format must be json or table');
      const pattern = options.testGlob || recommendedGlob(framework);
      const files = (await glob(pattern, { cwd: root, nodir: true }))
        .map(file => file.split(path.sep).join('/'))
        .sort();
      const timings = await loadTimingData(path.resolve(root, options.history));
      const result = splitTests(files, {
        runnerCount,
        framework,
        timings,
        flakyFiles: options.flakyTests
          .split(',')
          .map(v => v.trim())
          .filter(Boolean),
      });
      if (options.format === 'json')
        console.log(JSON.stringify({ framework, pattern, ...result }, null, 2));
      else {
        console.log(
          `Framework: ${framework} | Glob: ${pattern} | Dry run: ${options.dryRun ? 'yes' : 'no'}`
        );
        for (const runner of result.runners)
          console.log(
            `Runner ${runner.index + 1}${runner.flaky ? ' (flaky)' : ''}: ${runner.estimatedDurationMs} ms — ${runner.files.join(', ') || '(no tests)'}`
          );
        console.log(
          `Total: ${result.totalEstimatedDurationMs} ms | Longest runner: ${result.maxRunnerDurationMs} ms`
        );
      }
    }
  );
void program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
