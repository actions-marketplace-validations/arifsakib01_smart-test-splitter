"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMA_ALPHA = void 0;
exports.mergeTimingData = mergeTimingData;
exports.loadTimingData = loadTimingData;
exports.saveTimingData = saveTimingData;
exports.downloadTimingArtifact = downloadTimingArtifact;
exports.uploadTimingArtifact = uploadTimingArtifact;
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const node_os_1 = __importDefault(require("node:os"));
const artifact_1 = __importDefault(require("@actions/artifact"));
exports.EMA_ALPHA = 0.3;
function mergeTimingData(previous, current, alpha = exports.EMA_ALPHA) {
    if (!(alpha > 0 && alpha <= 1))
        throw new Error('EMA alpha must be in (0, 1]');
    const merged = { ...previous };
    for (const [file, next] of Object.entries(current)) {
        if (!Number.isFinite(next.durationMs) || next.durationMs <= 0)
            continue;
        const old = previous[file];
        merged[file] =
            old && Number.isFinite(old.durationMs)
                ? {
                    durationMs: Math.round(alpha * next.durationMs + (1 - alpha) * old.durationMs),
                    samples: (old.samples ?? 1) + 1,
                }
                : { durationMs: Math.round(next.durationMs), samples: 1 };
    }
    return merged;
}
async function loadTimingData(filePath) {
    try {
        const contents = (await promises_1.default.readFile(filePath, 'utf8')).replace(/^\uFEFF/, '');
        const raw = JSON.parse(contents);
        if (!raw || typeof raw !== 'object')
            throw new Error('expected a JSON object');
        const document = raw;
        const candidate = 'tests' in raw
            ? document.tests
            : document.testFiles
                ? Object.fromEntries(Object.entries(document.testFiles).map(([file, value]) => [
                    file,
                    { durationMs: value.durationMs, samples: value.runCount },
                ]))
                : raw;
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
            throw new Error('expected tests mapping');
        for (const [file, entry] of Object.entries(candidate)) {
            if (!file ||
                !entry ||
                typeof entry !== 'object' ||
                !Number.isFinite(entry.durationMs) ||
                entry.durationMs <= 0)
                throw new Error(`invalid timing entry for ${file}`);
            if (entry.samples !== undefined && (!Number.isInteger(entry.samples) || entry.samples < 1))
                throw new Error(`invalid sample count for ${file}`);
        }
        return candidate;
    }
    catch (error) {
        if (error.code === 'ENOENT')
            return {};
        throw new Error(`Could not load timing data at ${filePath}: ${error.message}`);
    }
}
async function saveTimingData(filePath, timings) {
    await promises_1.default.mkdir(node_path_1.default.dirname(node_path_1.default.resolve(filePath)), { recursive: true });
    const document = {
        version: 1,
        updatedAt: new Date().toISOString(),
        tests: timings,
    };
    await promises_1.default.writeFile(filePath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
}
async function downloadTimingArtifact(client, artifactName, token) {
    const repo = process.env.GITHUB_REPOSITORY;
    const runId = Number(process.env.GITHUB_RUN_ID);
    if (!repo || !Number.isInteger(runId))
        return {};
    const [owner, repository] = repo.split('/');
    if (!owner || !repository)
        throw new Error(`Invalid GITHUB_REPOSITORY value: ${repo}`);
    const runs = await client.rest.actions.listWorkflowRunsForRepo({
        owner,
        repo: repository,
        status: 'completed',
        per_page: 20,
    });
    for (const run of runs.data.workflow_runs) {
        if (run.id === runId)
            continue;
        const artifacts = await client.rest.actions.listWorkflowRunArtifacts({
            owner,
            repo: repository,
            run_id: run.id,
            per_page: 100,
        });
        const artifactMetadata = artifacts.data.artifacts.find(item => item.name === artifactName && !item.expired);
        if (!artifactMetadata)
            continue;
        const temp = await promises_1.default.mkdtemp(node_path_1.default.join(node_os_1.default.tmpdir(), 'smart-test-splitter-'));
        try {
            await artifact_1.default.downloadArtifact(artifactMetadata.id, {
                path: temp,
                findBy: {
                    workflowRunId: run.id,
                    repositoryOwner: owner,
                    repositoryName: repository,
                    token,
                },
            });
            const entries = await promises_1.default.readdir(temp);
            const jsonFile = entries.find(entry => entry.endsWith('.json'));
            if (!jsonFile)
                throw new Error(`Timing artifact ${artifactName} contains no JSON file`);
            return await loadTimingData(node_path_1.default.join(temp, jsonFile));
        }
        finally {
            await promises_1.default.rm(temp, { recursive: true, force: true });
        }
    }
    return {};
}
async function uploadTimingArtifact(filePath, artifactName) {
    await artifact_1.default.uploadArtifact(artifactName, [filePath], node_path_1.default.dirname(node_path_1.default.resolve(filePath)));
}
//# sourceMappingURL=history.js.map