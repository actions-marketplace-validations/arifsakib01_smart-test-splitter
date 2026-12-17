/**
 * Core types for smart-test-splitter
 */
export interface TestFile {
    path: string;
    framework: TestFramework;
    estimatedDurationMs: number;
    actualDurationMs?: number;
    sizeBytes: number;
    importCount: number;
    isFlaky: boolean;
    lastRunTimestamp?: number;
}
export type TestFramework = "jest" | "vitest" | "playwright" | "cypress" | "pytest" | "go-test" | "cargo-test" | "unknown";
export interface SplitOptions {
    testGlob: string;
    runnerCount: number;
    historicalDataPath?: string;
    failFast: boolean;
    testFramework?: TestFramework;
    flakyTests?: string[];
    minDurationMs: number;
    maxDurationMs: number;
    cacheKey?: string;
    uploadTimingArtifact: boolean;
    timingArtifactName: string;
}
export interface SplitResult {
    matrix: RunnerMatrixEntry[];
    runnerTests: Record<number, string[]>;
    runnerCount: number;
    totalEstimatedDurationMs: number;
    maxRunnerDurationMs: number;
    timingDataPath: string;
}
export interface RunnerMatrixEntry {
    runner: number;
    tests: string[];
    estimatedDurationMs: number;
}
export interface HistoricalTimingData {
    version: number;
    timestamp: number;
    testFiles: Record<string, TestFileTiming>;
    metadata: {
        framework: TestFramework;
        runnerCount: number;
        totalDurationMs: number;
    };
}
export interface TestFileTiming {
    path: string;
    durationMs: number;
    sizeBytes: number;
    importCount: number;
    runCount: number;
    lastRun: number;
    framework: TestFramework;
}
export interface FrameworkDetectionResult {
    framework: TestFramework;
    configFiles: string[];
    testCommand: string;
    confidence: number;
}
export interface SplitterConfig {
    minDurationMs: number;
    maxDurationMs: number;
    flakyTestMultiplier: number;
    historyWeight: number;
    heuristicWeight: number;
}
