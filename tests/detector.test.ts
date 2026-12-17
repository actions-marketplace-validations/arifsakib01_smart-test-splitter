import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  detectFramework,
  discoverTestCandidates,
  isFramework,
  recommendedGlob,
} from '../src/detector';
const created: string[] = [];
function project(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'detector-'));
  created.push(root);
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return root;
}
afterEach(() => {
  for (const root of created.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});
describe('detectFramework', () => {
  test.each([
    [{ 'playwright.config.ts': '' }, 'playwright'],
    [{ 'cypress.config.js': '' }, 'cypress'],
    [{ 'vite.config.ts': '' }, 'vitest'],
    [{ 'jest.config.js': '' }, 'jest'],
    [{ 'pytest.ini': '' }, 'pytest'],
    [{ 'go.mod': 'module example' }, 'go-test'],
    [{ 'Cargo.toml': '[package]' }, 'cargo-test'],
  ] as Array<[Record<string, string>, string]>)(
    'detects framework from config %s',
    (files, framework) => {
      expect(detectFramework(project(files)).framework).toBe(framework);
    }
  );
  test('detects package dependencies and file patterns', () => {
    expect(
      detectFramework(project({ 'package.json': '{"devDependencies":{"vitest":"*"}}' })).framework
    ).toBe('vitest');
    expect(detectFramework(project({}), ['pkg/example_test.go']).framework).toBe('go-test');
    expect(detectFramework(project({}), ['tests/test_api.py']).framework).toBe('pytest');
    expect(detectFramework(project({}), ['src/example.test.ts']).framework).toBe('jest');
  });
  test('discovers test source patterns while skipping generated folders', () => {
    const root = project({
      'src/unit.test.ts': '',
      'node_modules/pkg/ignore.test.ts': '',
      'pkg/test_api.py': '',
      'pkg/api_test.go': '',
    });
    expect(discoverTestCandidates(root).sort()).toEqual([
      'pkg/api_test.go',
      'pkg/test_api.py',
      'src/unit.test.ts',
    ]);
  });
  test('returns a conservative default and validates helpers', () => {
    expect(detectFramework(project({})).confidence).toBe('low');
    expect(recommendedGlob('pytest')).toBe('**/test_*.py');
    expect(isFramework('vitest')).toBe(true);
    expect(isFramework('unknown')).toBe(false);
  });
  test('surfaces invalid package json', () => {
    expect(() => detectFramework(project({ 'package.json': '{' }))).toThrow(/Could not parse/);
  });
});
