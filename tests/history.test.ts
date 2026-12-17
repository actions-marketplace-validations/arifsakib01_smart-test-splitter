import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mergeTimingData, loadTimingData, saveTimingData } from '../src/history';
describe('timing history', () => {
  test('applies EMA and tracks samples', () => {
    expect(
      mergeTimingData(
        { a: { durationMs: 100, samples: 2 } },
        { a: { durationMs: 200 }, b: { durationMs: 50 } }
      )
    ).toEqual({ a: { durationMs: 130, samples: 3 }, b: { durationMs: 50, samples: 1 } });
  });
  test('rejects invalid alpha and ignores invalid observations', () => {
    expect(() => mergeTimingData({}, {}, 0)).toThrow(/EMA alpha/);
    expect(mergeTimingData({}, { a: { durationMs: -1 } })).toEqual({});
  });
  test('persists and reads versioned history, and allows a missing file', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'history-'));
    const target = path.join(root, 'nested', 'history.json');
    await saveTimingData(target, { 'a.test.ts': { durationMs: 123, samples: 2 } });
    expect(await loadTimingData(target)).toEqual({ 'a.test.ts': { durationMs: 123, samples: 2 } });
    expect(await loadTimingData(path.join(root, 'absent.json'))).toEqual({});
    await fs.rm(root, { recursive: true, force: true });
  });
  test('loads legacy testFiles timing history', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'history-'));
    const target = path.join(root, 'legacy.json');
    await fs.writeFile(
      target,
      JSON.stringify({ testFiles: { 'a.test.ts': { durationMs: 180, runCount: 4 } } })
    );
    expect(await loadTimingData(target)).toEqual({ 'a.test.ts': { durationMs: 180, samples: 4 } });
    await fs.rm(root, { recursive: true, force: true });
  });
  test('rejects invalid entries in otherwise valid JSON', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'history-'));
    const target = path.join(root, 'bad-entry.json');
    await fs.writeFile(target, JSON.stringify({ tests: { broken: { durationMs: -2 } } }));
    await expect(loadTimingData(target)).rejects.toThrow(/invalid timing entry/);
    await fs.rm(root, { recursive: true, force: true });
  });
  test('reports malformed history', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'history-'));
    const target = path.join(root, 'bad.json');
    await fs.writeFile(target, '{');
    await expect(loadTimingData(target)).rejects.toThrow(/Could not load timing data/);
    await fs.rm(root, { recursive: true, force: true });
  });
});
