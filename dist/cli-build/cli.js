#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const node_path_1 = __importDefault(require("node:path"));
const glob_1 = require("glob");
const detector_1 = require("./detector");
const history_1 = require("./history");
const splitter_1 = require("./splitter");
const program = new commander_1.Command();
program
    .name('smart-test-splitter')
    .description('Plan balanced test shards locally')
    .version('1.0.0');
program
    .command('split')
    .option('--test-glob <pattern>', 'test file glob')
    .option('--runners <count>', 'parallel runner count', '2')
    .option('--dry-run', 'print a plan without modifying timing data', false)
    .option('--framework <framework>', 'test framework (auto, jest, vitest, playwright, cypress, pytest, go-test, cargo-test)', 'auto')
    .option('--format <format>', 'output format: json or table', 'table')
    .option('--history <path>', 'timing history JSON', '.github/test-timings.json')
    .option('--flaky-tests <patterns>', 'comma-separated flaky test path patterns', '')
    .action(async (options) => {
    const runnerCount = Number(options.runners);
    if (!Number.isInteger(runnerCount) || runnerCount < 1)
        throw new Error('--runners must be a positive integer');
    const root = process.cwd();
    const detected = (0, detector_1.detectFramework)(root);
    if (options.framework !== 'auto' && !(0, detector_1.isFramework)(options.framework))
        throw new Error(`Unsupported framework: ${options.framework}`);
    const framework = options.framework === 'auto' ? detected.framework : options.framework;
    if (options.format !== 'json' && options.format !== 'table')
        throw new Error('--format must be json or table');
    const pattern = options.testGlob || (0, detector_1.recommendedGlob)(framework);
    const files = (await (0, glob_1.glob)(pattern, { cwd: root, nodir: true }))
        .map(file => file.split(node_path_1.default.sep).join('/'))
        .sort();
    const timings = await (0, history_1.loadTimingData)(node_path_1.default.resolve(root, options.history));
    const result = (0, splitter_1.splitTests)(files, {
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
        console.log(`Framework: ${framework} | Glob: ${pattern} | Dry run: ${options.dryRun ? 'yes' : 'no'}`);
        for (const runner of result.runners)
            console.log(`Runner ${runner.index + 1}${runner.flaky ? ' (flaky)' : ''}: ${runner.estimatedDurationMs} ms — ${runner.files.join(', ') || '(no tests)'}`);
        console.log(`Total: ${result.totalEstimatedDurationMs} ms | Longest runner: ${result.maxRunnerDurationMs} ms`);
    }
});
void program.parseAsync(process.argv).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
});
//# sourceMappingURL=cli.js.map