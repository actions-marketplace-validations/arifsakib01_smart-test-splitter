import type { Framework } from './detector';
export interface TimingEntry {
    durationMs: number;
    samples?: number;
}
export type TimingData = Record<string, TimingEntry>;
export interface SplitOptions {
    runnerCount: number;
    framework: Framework;
    timings?: TimingData;
    flakyFiles?: string[];
    minDurationMs?: number;
    maxDurationMs?: number;
}
export interface RunnerPlan {
    index: number;
    files: string[];
    estimatedDurationMs: number;
    flaky: boolean;
}
export interface SplitResult {
    runners: RunnerPlan[];
    totalEstimatedDurationMs: number;
    maxRunnerDurationMs: number;
}
export declare function estimateDuration(file: string, framework: Framework, timings?: TimingData, minDurationMs?: number, maxDurationMs?: number): number;
export declare function splitTests(files: string[], options: SplitOptions): SplitResult;
