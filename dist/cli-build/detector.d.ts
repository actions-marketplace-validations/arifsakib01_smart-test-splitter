export declare const FRAMEWORKS: readonly ["jest", "vitest", "playwright", "cypress", "pytest", "go-test", "cargo-test"];
export type Framework = (typeof FRAMEWORKS)[number];
export interface DetectionResult {
    framework: Framework;
    testGlob: string;
    confidence: 'high' | 'medium' | 'low';
}
export declare function discoverTestCandidates(root: string): string[];
export declare function detectFramework(root?: string, candidateFiles?: string[]): DetectionResult;
export declare function isFramework(value: string): value is Framework;
export declare function recommendedGlob(framework: Framework): string;
