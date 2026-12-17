import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import artifact from '@actions/artifact';
import { GitHub } from '@actions/github/lib/utils';
type GitHubClient = InstanceType<typeof GitHub>;
import type { TimingData } from './splitter';
export const EMA_ALPHA = 0.3;
interface HistoryDocument {
  version: 1;
  updatedAt: string;
  tests: TimingData;
}
export function mergeTimingData(
  previous: TimingData,
  current: TimingData,
  alpha = EMA_ALPHA
): TimingData {
  if (!(alpha > 0 && alpha <= 1)) throw new Error('EMA alpha must be in (0, 1]');
  const merged: TimingData = { ...previous };
  for (const [file, next] of Object.entries(current)) {
    if (!Number.isFinite(next.durationMs) || next.durationMs <= 0) continue;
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
export async function loadTimingData(filePath: string): Promise<TimingData> {
  try {
    const contents = (await fs.readFile(filePath, 'utf8')).replace(/^\uFEFF/, '');
    const raw: unknown = JSON.parse(contents);
    if (!raw || typeof raw !== 'object') throw new Error('expected a JSON object');
    const document = raw as HistoryDocument & {
      testFiles?: Record<string, { durationMs: number; runCount?: number }>;
    };
    const candidate: TimingData =
      'tests' in raw
        ? document.tests
        : document.testFiles
          ? Object.fromEntries(
              Object.entries(document.testFiles).map(([file, value]) => [
                file,
                { durationMs: value.durationMs, samples: value.runCount },
              ])
            )
          : (raw as TimingData);
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
      throw new Error('expected tests mapping');
    for (const [file, entry] of Object.entries(candidate)) {
      if (
        !file ||
        !entry ||
        typeof entry !== 'object' ||
        !Number.isFinite(entry.durationMs) ||
        entry.durationMs <= 0
      )
        throw new Error(`invalid timing entry for ${file}`);
      if (entry.samples !== undefined && (!Number.isInteger(entry.samples) || entry.samples < 1))
        throw new Error(`invalid sample count for ${file}`);
    }
    return candidate;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw new Error(`Could not load timing data at ${filePath}: ${(error as Error).message}`);
  }
}
export async function saveTimingData(filePath: string, timings: TimingData): Promise<void> {
  await fs.mkdir(path.dirname(path.resolve(filePath)), { recursive: true });
  const document: HistoryDocument = {
    version: 1,
    updatedAt: new Date().toISOString(),
    tests: timings,
  };
  await fs.writeFile(filePath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
}
export async function downloadTimingArtifact(
  client: GitHubClient,
  artifactName: string,
  token: string
): Promise<TimingData> {
  const repo = process.env.GITHUB_REPOSITORY;
  const runId = Number(process.env.GITHUB_RUN_ID);
  if (!repo || !Number.isInteger(runId)) return {};
  const [owner, repository] = repo.split('/');
  if (!owner || !repository) throw new Error(`Invalid GITHUB_REPOSITORY value: ${repo}`);
  const runs = await client.rest.actions.listWorkflowRunsForRepo({
    owner,
    repo: repository,
    status: 'completed',
    per_page: 20,
  });
  for (const run of runs.data.workflow_runs) {
    if (run.id === runId) continue;
    const artifacts = await client.rest.actions.listWorkflowRunArtifacts({
      owner,
      repo: repository,
      run_id: run.id,
      per_page: 100,
    });
    const artifactMetadata = artifacts.data.artifacts.find(
      item => item.name === artifactName && !item.expired
    );
    if (!artifactMetadata) continue;
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'smart-test-splitter-'));
    try {
      await artifact.downloadArtifact(artifactMetadata.id, {
        path: temp,
        findBy: {
          workflowRunId: run.id,
          repositoryOwner: owner,
          repositoryName: repository,
          token,
        },
      });
      const entries = await fs.readdir(temp);
      const jsonFile = entries.find(entry => entry.endsWith('.json'));
      if (!jsonFile) throw new Error(`Timing artifact ${artifactName} contains no JSON file`);
      return await loadTimingData(path.join(temp, jsonFile));
    } finally {
      await fs.rm(temp, { recursive: true, force: true });
    }
  }
  return {};
}
export async function uploadTimingArtifact(filePath: string, artifactName: string): Promise<void> {
  await artifact.uploadArtifact(artifactName, [filePath], path.dirname(path.resolve(filePath)));
}
