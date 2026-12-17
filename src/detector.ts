import fs from 'node:fs';
import path from 'node:path';

export const FRAMEWORKS = [
  'jest',
  'vitest',
  'playwright',
  'cypress',
  'pytest',
  'go-test',
  'cargo-test',
] as const;
export type Framework = (typeof FRAMEWORKS)[number];
export interface DetectionResult {
  framework: Framework;
  testGlob: string;
  confidence: 'high' | 'medium' | 'low';
}

const GLOBS: Record<Framework, string> = {
  jest: '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
  vitest: '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
  playwright: '**/*.{spec,test}.{js,jsx,ts,tsx,mjs,cjs}',
  cypress: 'cypress/e2e/**/*.{cy,spec}.{js,jsx,ts,tsx}',
  pytest: '**/test_*.py',
  'go-test': '**/*_test.go',
  'cargo-test': '**/*.rs',
};
function exists(root: string, names: string[]): boolean {
  return names.some(name => fs.existsSync(path.join(root, name)));
}
function packageHas(root: string, names: string[]): boolean {
  const packagePath = path.join(root, 'package.json');
  if (!fs.existsSync(packagePath)) return false;
  try {
    const pkg: unknown = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    if (!pkg || typeof pkg !== 'object') return false;
    const record = pkg as Record<string, unknown>;
    const deps = [record.dependencies, record.devDependencies, record.peerDependencies].filter(
      (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object'
    );
    return names.some(name => deps.some(entry => name in entry));
  } catch (error) {
    throw new Error(`Could not parse ${packagePath}: ${(error as Error).message}`);
  }
}
export function discoverTestCandidates(root: string): string[] {
  const ignored = new Set([
    '.git',
    'node_modules',
    'dist',
    'coverage',
    '.next',
    'vendor',
    '.venv',
    'venv',
    '.pytest_cache',
    '.idea',
    '.turbo',
    'build',
    'out',
  ]);
  const found: string[] = [];
  function visit(directory: string, relative: string): void {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory() && ignored.has(entry.name)) continue;
      const absolute = path.join(directory, entry.name);
      const rel = path.join(relative, entry.name).split(path.sep).join('/');
      if (entry.isDirectory()) visit(absolute, rel);
      else if (
        /(?:^|\/)test_[^/]*\.py$|(?:^|\/)[^/]*_test\.py$|(?:^|\/)[^/]*_test\.go$|\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)tests\/.*\.rs$/.test(
          rel
        )
      )
        found.push(rel);
    }
  }
  visit(root, '');
  return found;
}
export function detectFramework(
  root = process.cwd(),
  candidateFiles: string[] = []
): DetectionResult {
  const files = candidateFiles.map(file => file.replace(/\\/g, '/'));
  if (
    exists(root, ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs']) ||
    packageHas(root, ['@playwright/test', 'playwright'])
  )
    return { framework: 'playwright', testGlob: GLOBS.playwright, confidence: 'high' };
  if (
    exists(root, ['cypress.config.ts', 'cypress.config.js', 'cypress.config.mjs']) ||
    packageHas(root, ['cypress'])
  )
    return { framework: 'cypress', testGlob: GLOBS.cypress, confidence: 'high' };
  if (
    exists(root, ['vite.config.ts', 'vite.config.js', 'vitest.config.ts', 'vitest.config.js']) ||
    packageHas(root, ['vitest'])
  )
    return { framework: 'vitest', testGlob: GLOBS.vitest, confidence: 'high' };
  if (
    exists(root, ['jest.config.ts', 'jest.config.js', 'jest.config.mjs', 'jest.config.cjs']) ||
    packageHas(root, ['jest'])
  )
    return { framework: 'jest', testGlob: GLOBS.jest, confidence: 'high' };
  if (
    exists(root, ['pytest.ini', 'pyproject.toml', 'setup.py', 'tox.ini']) ||
    files.some(f => f.endsWith('.py'))
  )
    return {
      framework: 'pytest',
      testGlob: GLOBS.pytest,
      confidence: files.some(f => f.endsWith('.py')) ? 'medium' : 'high',
    };
  if (exists(root, ['go.mod']) || files.some(f => f.endsWith('_test.go')))
    return { framework: 'go-test', testGlob: GLOBS['go-test'], confidence: 'high' };
  if (exists(root, ['Cargo.toml']) || files.some(f => f.endsWith('.rs')))
    return { framework: 'cargo-test', testGlob: GLOBS['cargo-test'], confidence: 'high' };
  if (files.some(f => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f)))
    return { framework: 'jest', testGlob: GLOBS.jest, confidence: 'medium' };
  return { framework: 'jest', testGlob: GLOBS.jest, confidence: 'low' };
}
export function isFramework(value: string): value is Framework {
  return (FRAMEWORKS as readonly string[]).includes(value);
}
export function recommendedGlob(framework: Framework): string {
  return GLOBS[framework];
}
