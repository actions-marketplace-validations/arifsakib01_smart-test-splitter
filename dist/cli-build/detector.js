"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FRAMEWORKS = void 0;
exports.discoverTestCandidates = discoverTestCandidates;
exports.detectFramework = detectFramework;
exports.isFramework = isFramework;
exports.recommendedGlob = recommendedGlob;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
exports.FRAMEWORKS = [
    'jest',
    'vitest',
    'playwright',
    'cypress',
    'pytest',
    'go-test',
    'cargo-test',
];
const GLOBS = {
    jest: '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
    vitest: '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
    playwright: '**/*.{spec,test}.{js,jsx,ts,tsx,mjs,cjs}',
    cypress: 'cypress/e2e/**/*.{cy,spec}.{js,jsx,ts,tsx}',
    pytest: '**/test_*.py',
    'go-test': '**/*_test.go',
    'cargo-test': '**/*.rs',
};
function exists(root, names) {
    return names.some(name => node_fs_1.default.existsSync(node_path_1.default.join(root, name)));
}
function packageHas(root, names) {
    const packagePath = node_path_1.default.join(root, 'package.json');
    if (!node_fs_1.default.existsSync(packagePath))
        return false;
    try {
        const pkg = JSON.parse(node_fs_1.default.readFileSync(packagePath, 'utf8'));
        if (!pkg || typeof pkg !== 'object')
            return false;
        const record = pkg;
        const deps = [record.dependencies, record.devDependencies, record.peerDependencies].filter((entry) => !!entry && typeof entry === 'object');
        return names.some(name => deps.some(entry => name in entry));
    }
    catch (error) {
        throw new Error(`Could not parse ${packagePath}: ${error.message}`);
    }
}
function discoverTestCandidates(root) {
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
    const found = [];
    function visit(directory, relative) {
        for (const entry of node_fs_1.default.readdirSync(directory, { withFileTypes: true })) {
            if (entry.isDirectory() && ignored.has(entry.name))
                continue;
            const absolute = node_path_1.default.join(directory, entry.name);
            const rel = node_path_1.default.join(relative, entry.name).split(node_path_1.default.sep).join('/');
            if (entry.isDirectory())
                visit(absolute, rel);
            else if (/(?:^|\/)test_[^/]*\.py$|(?:^|\/)[^/]*_test\.py$|(?:^|\/)[^/]*_test\.go$|\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)tests\/.*\.rs$/.test(rel))
                found.push(rel);
        }
    }
    visit(root, '');
    return found;
}
function detectFramework(root = process.cwd(), candidateFiles = []) {
    const files = candidateFiles.map(file => file.replace(/\\/g, '/'));
    if (exists(root, ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs']) ||
        packageHas(root, ['@playwright/test', 'playwright']))
        return { framework: 'playwright', testGlob: GLOBS.playwright, confidence: 'high' };
    if (exists(root, ['cypress.config.ts', 'cypress.config.js', 'cypress.config.mjs']) ||
        packageHas(root, ['cypress']))
        return { framework: 'cypress', testGlob: GLOBS.cypress, confidence: 'high' };
    if (exists(root, ['vite.config.ts', 'vite.config.js', 'vitest.config.ts', 'vitest.config.js']) ||
        packageHas(root, ['vitest']))
        return { framework: 'vitest', testGlob: GLOBS.vitest, confidence: 'high' };
    if (exists(root, ['jest.config.ts', 'jest.config.js', 'jest.config.mjs', 'jest.config.cjs']) ||
        packageHas(root, ['jest']))
        return { framework: 'jest', testGlob: GLOBS.jest, confidence: 'high' };
    if (exists(root, ['pytest.ini', 'pyproject.toml', 'setup.py', 'tox.ini']) ||
        files.some(f => f.endsWith('.py')))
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
function isFramework(value) {
    return exports.FRAMEWORKS.includes(value);
}
function recommendedGlob(framework) {
    return GLOBS[framework];
}
//# sourceMappingURL=detector.js.map