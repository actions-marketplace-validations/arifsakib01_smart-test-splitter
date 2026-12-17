"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.estimateDuration = estimateDuration;
exports.splitTests = splitTests;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const minimatch_1 = require("minimatch");
const MULTIPLIERS = {
    jest: 1,
    vitest: 0.9,
    playwright: 2.5,
    cypress: 2.2,
    pytest: 1.1,
    'go-test': 0.8,
    'cargo-test': 1.2,
};
function estimateDuration(file, framework, timings = {}, minDurationMs = 1000, maxDurationMs = 600000) {
    const history = timings[file] ?? timings[node_path_1.default.normalize(file)] ?? timings[file.replace(/\\/g, '/')];
    if (history && Number.isFinite(history.durationMs) && history.durationMs > 0)
        return Math.max(minDurationMs, Math.min(maxDurationMs, history.durationMs));
    let bytes = 0;
    let imports = 0;
    try {
        const content = node_fs_1.default.readFileSync(file, 'utf8');
        bytes = Buffer.byteLength(content, 'utf8');
        imports = (content.match(/^\s*(?:import\s|const\s+.+?\s*=\s*require\s*\(|from\s+['"])/gm) ?? [])
            .length;
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            throw error;
        bytes = 0;
    }
    return Math.max(minDurationMs, Math.min(maxDurationMs, Math.round((500 + bytes / 120 + imports * 100) * MULTIPLIERS[framework])));
}
function matchesGlob(file, pattern) {
    return (0, minimatch_1.minimatch)(file.split(String.fromCharCode(92)).join('/'), pattern, { dot: true });
}
function splitTests(files, options) {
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
    const bins = Array.from({ length: options.runnerCount }, (_, index) => ({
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
        const runner = bins.reduce((lightest, current) => current.estimatedDurationMs < lightest.estimatedDurationMs ? current : lightest);
        runner.files.push(test.file);
        runner.estimatedDurationMs += test.duration;
    }
    if (flaky.length > 0) {
        const flakyRunner = {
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
//# sourceMappingURL=splitter.js.map