"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const core = __importStar(require("@actions/core"));
const glob = __importStar(require("@actions/glob"));
const github = __importStar(require("@actions/github"));
const node_path_1 = __importDefault(require("node:path"));
const detector_1 = require("./detector");
const history_1 = require("./history");
const splitter_1 = require("./splitter");
function parsePositiveInteger(value, name) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1)
        throw new Error(`${name} must be a positive integer`);
    return parsed;
}
function parsePatterns(value) {
    return value
        .split(',')
        .map(pattern => pattern.trim())
        .filter(Boolean);
}
async function main() {
    try {
        const root = process.env.GITHUB_WORKSPACE ?? process.cwd();
        const cacheKey = core.getInput('cache-key');
        if (cacheKey)
            core.debug('Caller-managed cache key configured; timing artifacts use timing-artifact-name.');
        const frameworkInput = core.getInput('test-framework') || 'auto';
        const detected = (0, detector_1.detectFramework)(root, (0, detector_1.discoverTestCandidates)(root));
        if (frameworkInput !== 'auto' && !(0, detector_1.isFramework)(frameworkInput))
            throw new Error(`Unsupported test-framework: ${frameworkInput}`);
        const framework = frameworkInput === 'auto' ? detected.framework : frameworkInput;
        const pattern = core.getInput('test-glob') || (0, detector_1.recommendedGlob)(framework);
        const globber = await glob.create(node_path_1.default.resolve(root, pattern), { implicitDescendants: false });
        const files = (await globber.glob())
            .map(file => node_path_1.default.relative(root, file).split(node_path_1.default.sep).join('/'))
            .sort();
        if (files.length === 0 && core.getBooleanInput('fail-fast'))
            throw new Error(`No test files matched glob: ${pattern}`);
        if (files.length === 0)
            core.warning(`No test files matched glob: ${pattern}`);
        const runnerCount = parsePositiveInteger(core.getInput('runner-count') || '2', 'runner-count');
        const minDurationMs = Number(core.getInput('min-duration-ms') || '1000');
        const maxDurationMs = Number(core.getInput('max-duration-ms') || '600000');
        if (!Number.isFinite(minDurationMs) || !Number.isFinite(maxDurationMs))
            throw new Error('Duration inputs must be finite numbers');
        const historyPath = node_path_1.default.resolve(root, core.getInput('historical-data-path') || '.github/test-timings.json');
        const localHistory = await (0, history_1.loadTimingData)(historyPath);
        const token = core.getInput('github-token') || process.env.GITHUB_TOKEN || '';
        const artifactHistory = token
            ? await (0, history_1.downloadTimingArtifact)(github.getOctokit(token), core.getInput('timing-artifact-name') || 'smart-test-splitter-timings', token)
            : {};
        const timings = { ...artifactHistory, ...localHistory };
        const plan = (0, splitter_1.splitTests)(files, {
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
        core.info(`Detected ${framework} (${detected.confidence} confidence); matched ${files.length} files across ${plan.runners.length} runners.`);
        const observationsPath = core.getInput('new-timing-data-path');
        const observations = observationsPath
            ? await (0, history_1.loadTimingData)(node_path_1.default.resolve(root, observationsPath))
            : {};
        const updatedHistory = (0, history_1.mergeTimingData)(timings, observations);
        await (0, history_1.saveTimingData)(historyPath, updatedHistory);
        if (core.getBooleanInput('upload-timing-artifact'))
            await (0, history_1.uploadTimingArtifact)(historyPath, core.getInput('timing-artifact-name') || 'smart-test-splitter-timings');
    }
    catch (error) {
        core.setFailed(error instanceof Error ? error.message : String(error));
    }
}
if (require.main === module)
    void main();
//# sourceMappingURL=main.js.map