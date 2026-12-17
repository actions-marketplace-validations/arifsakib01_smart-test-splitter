import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { estimateDuration, splitTests } from '../src/splitter';
describe('splitTests', () => {
  test('balances known durations with LPT and includes every file once', () => {
    const files = ['a.test.ts', 'b.test.ts', 'c.test.ts', 'd.test.ts'];
    const result = splitTests(files, {
      runnerCount: 2,
      framework: 'jest',
      timings: {
        'a.test.ts': { durationMs: 10 },
        'b.test.ts': { durationMs: 9 },
        'c.test.ts': { durationMs: 8 },
        'd.test.ts': { durationMs: 7 },
      },
      minDurationMs: 1,
    });
    expect(result.runners.map(r => r.estimatedDurationMs).sort((a, b) => a - b)).toEqual([17, 17]);
    expect(result.runners.flatMap(r => r.files).sort()).toEqual(files);
    expect(result.maxRunnerDurationMs).toBe(17);
  });
  test('supports empty input and a single runner', () => {
    expect(splitTests([], { runnerCount: 3, framework: 'jest' }).runners).toHaveLength(3);
    expect(
      splitTests(['x.test.ts'], {
        runnerCount: 1,
        framework: 'jest',
        timings: { 'x.test.ts': { durationMs: 4 } },
        minDurationMs: 1,
      }).maxRunnerDurationMs
    ).toBe(4);
  });
  test('places flaky tests on a dedicated additional runner at triple weight', () => {
    const result = splitTests(['normal.spec.ts', 'unstable.spec.ts'], {
      runnerCount: 1,
      framework: 'jest',
      flakyFiles: ['**/unstable.spec.ts'],
      timings: { 'normal.spec.ts': { durationMs: 10 }, 'unstable.spec.ts': { durationMs: 20 } },
      minDurationMs: 1,
    });
    expect(result.runners).toHaveLength(2);
    expect(result.runners[1]).toMatchObject({
      files: ['unstable.spec.ts'],
      estimatedDurationMs: 60,
      flaky: true,
    });
  });
  test('uses bounded metadata fallback estimate when no timing exists', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'splitter-'));
    const file = path.join(dir, 'sample.ts');
    fs.writeFileSync(file, "import x from 'x';\nexport const y = 1;\n");
    expect(estimateDuration(file, 'jest', {}, 1, 2000)).toBeGreaterThan(500);
    expect(estimateDuration('missing', 'jest', {}, 123, 456)).toBe(456);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  test('validates runner count and duration bounds', () => {
    expect(() => splitTests([], { runnerCount: 0, framework: 'jest' })).toThrow(/runnerCount/);
    expect(() =>
      splitTests([], { runnerCount: 1, framework: 'jest', minDurationMs: 20, maxDurationMs: 10 })
    ).toThrow(/Duration bounds/);
  });
});
