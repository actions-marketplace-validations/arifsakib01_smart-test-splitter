/**
 * Tests for splitter logic
 */

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { splitTests, estimateDuration, discoverTestFiles, runSplit } from "./splitter";
import { TestFile, TestFramework, SplitterConfig } from "./types";

describe("splitter", () => {
  const originalCwd = process.cwd();
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-test-splitter-"));
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    // Clean up temp directory
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe("estimateDuration", () => {
    it("estimates duration based on file size", () => {
      const testFile = path.join(tmpDir, "test.test.ts");
      fs.writeFileSync(testFile, "test('foo', () => { expect(1).toBe(1); });");

      const duration = estimateDuration(testFile, "jest");
      expect(duration).toBeGreaterThanOrEqual(100);
      expect(duration).toBeLessThanOrEqual(300000);
    });

    it("increases estimate for larger files", () => {
      const smallFile = path.join(tmpDir, "small.test.ts");
      const largeFile = path.join(tmpDir, "large.test.ts");

      fs.writeFileSync(smallFile, "test('a', () => {});");
      fs.writeFileSync(largeFile, "test('a', () => {});".repeat(100));

      const smallDuration = estimateDuration(smallFile, "jest");
      const largeDuration = estimateDuration(largeFile, "jest");

      expect(largeDuration).toBeGreaterThan(smallDuration);
    });

    it("uses historical data when available", () => {
      const testFile = path.join(tmpDir, "test.test.ts");
      fs.writeFileSync(testFile, "test('foo', () => {});");

      const historicalData = {
        [testFile]: {
          path: testFile,
          durationMs: 5000,
          sizeBytes: 100,
          importCount: 0,
          runCount: 10,
          lastRun: Date.now(),
          framework: "jest" as TestFramework,
        },
      };

      const duration = estimateDuration(testFile, "jest", historicalData);
      expect(duration).toBe(5000);
    });

    it("applies framework-specific multipliers", () => {
      const testFile = path.join(tmpDir, "test.test.ts");
      fs.writeFileSync(testFile, "test('foo', () => {});".repeat(10));

      const jestDuration = estimateDuration(testFile, "jest");
      const playwrightDuration = estimateDuration(testFile, "playwright");
      const goDuration = estimateDuration(testFile, "go-test");

      expect(playwrightDuration).toBeGreaterThan(jestDuration);
      expect(goDuration).toBeLessThan(jestDuration);
    });
  });

  describe("splitTests", () => {
    const createTestFiles = (durations: number[]): TestFile[] =>
      durations.map((duration, i) => ({
        path: `test${i}.test.ts`,
        framework: "jest" as TestFramework,
        estimatedDurationMs: duration,
        sizeBytes: 1000,
        importCount: 5,
        isFlaky: false,
      }));

    it("distributes tests evenly by duration", () => {
      const tests = createTestFiles([1000, 1000, 1000, 1000]);
      const { runners, durations } = splitTests(tests, 2);

      expect(runners.length).toBe(2);
      expect(runners[0].length).toBe(2);
      expect(runners[1].length).toBe(2);
      expect(durations[0]).toBe(2000);
      expect(durations[1]).toBe(2000);
    });

    it("handles uneven durations with LPT algorithm", () => {
      const tests = createTestFiles([5000, 3000, 2000, 1000]);
      const { runners, durations } = splitTests(tests, 2);

      // LPT: 5000+1000=6000, 3000+2000=5000
      expect(durations[0]).toBe(6000);
      expect(durations[1]).toBe(5000);
    });

    it("handles more runners than tests", () => {
      const tests = createTestFiles([1000, 2000]);
      const { runners, durations } = splitTests(tests, 5);

      expect(runners.length).toBe(5);
      expect(runners[0].length).toBe(1);
      expect(runners[1].length).toBe(1);
      expect(runners[2].length).toBe(0);
      expect(runners[3].length).toBe(0);
      expect(runners[4].length).toBe(0);
    });

    it("isolates flaky tests on separate runner", () => {
      const tests = createTestFiles([1000, 1000, 1000, 1000]);
      tests[0].isFlaky = true;
      tests[1].isFlaky = true;

      const { runners, durations } = splitTests(tests, 3);

      // Runner 3 (index 2) should have flaky tests
      expect(runners[2].length).toBe(2);
      expect(runners[2].every((t) => t.isFlaky)).toBe(true);
      // Flaky tests get multiplier
      expect(durations[2]).toBe(6000); // (1000+1000) * 3
    });

    it("does not isolate flaky tests if only one runner", () => {
      const tests = createTestFiles([1000, 1000]);
      tests[0].isFlaky = true;

      const { runners, durations } = splitTests(tests, 1);

      expect(runners[0].length).toBe(2);
      expect(durations[0]).toBe(2000); // No multiplier with single runner
    });

    it("handles empty test list", () => {
      const { runners, durations } = splitTests([], 3);

      expect(runners.length).toBe(3);
      expect(runners.every((r) => r.length === 0)).toBe(true);
      expect(durations.every((d) => d === 0)).toBe(true);
    });
  });

  describe("discoverTestFiles", () => {
    it("finds test files matching glob", async () => {
      fs.mkdirSync("src", { recursive: true });
      fs.mkdirSync("tests", { recursive: true });

      fs.writeFileSync("src/foo.test.ts", "test('foo', () => {});");
      fs.writeFileSync("tests/bar.test.ts", "test('bar', () => {});");
      fs.writeFileSync("src/baz.ts", "// not a test");

      const files = await discoverTestFiles("**/*.test.ts", "jest");

      expect(files.length).toBe(2);
      expect(files.map((f) => path.basename(f.path)).sort()).toEqual(["bar.test.ts", "foo.test.ts"]);
    });

    it("marks flaky tests correctly", async () => {
      fs.writeFileSync("test1.test.ts", "test('foo', () => {});");
      fs.writeFileSync("test2.test.ts", "test('bar', () => {});");

      const files = await discoverTestFiles("*.test.ts", "jest", {}, ["test1.test.ts"]);

      expect(files.find((f) => f.path.endsWith("test1.test.ts"))?.isFlaky).toBe(true);
      expect(files.find((f) => f.path.endsWith("test2.test.ts"))?.isFlaky).toBe(false);
    });

    it("uses historical data for estimates", async () => {
      fs.writeFileSync("test1.test.ts", "test('foo', () => {});".repeat(100)); // Large file
      fs.writeFileSync("test2.test.ts", "test('bar', () => {});"); // Small file

      const historicalData = {
        "test1.test.ts": {
          path: "test1.test.ts",
          durationMs: 100, // Actually fast despite size
          sizeBytes: 10000,
          importCount: 10,
          runCount: 5,
          lastRun: Date.now(),
          framework: "jest" as TestFramework,
        },
      };

      const files = await discoverTestFiles("*.test.ts", "jest", historicalData);

      // test1 should use historical data (100ms) not heuristic
      const test1 = files.find((f) => f.path.endsWith("test1.test.ts"));
      expect(test1?.estimatedDurationMs).toBe(100);
    });
  });

  describe("runSplit integration", () => {
    it("splits a realistic test suite", async () => {
      fs.mkdirSync("src", { recursive: true });
      fs.mkdirSync("tests", { recursive: true });

      // Create varied test files
      fs.writeFileSync("tests/fast.test.ts", "test('fast', () => {});");
      fs.writeFileSync("tests/medium.test.ts", "test('medium', () => {});".repeat(50));
      fs.writeFileSync("tests/slow.test.ts", "test('slow', () => {});".repeat(200));
      fs.writeFileSync("tests/flaky.test.ts", "test('flaky', () => {});");
      fs.writeFileSync("src/notatest.ts", "// not a test");

      const result = await runSplit({
        testGlob: "**/*.test.ts",
        runnerCount: 3,
        historicalDataPath: undefined,
        failFast: true,
        testFramework: "jest",
        flakyTests: ["tests/flaky.test.ts"],
        minDurationMs: 100,
        maxDurationMs: 300000,
        cacheKey: undefined,
        uploadTimingArtifact: false,
        timingArtifactName: "test-timing-data",
      });

      expect(result.runnerCount).toBe(3);
      expect(result.matrix.length).toBe(3);
      expect(Object.values(result.runnerTests).flat().length).toBe(4);

      // Flaky test should be on runner 3
      expect(result.runnerTests[3]).toContain("tests/flaky.test.ts");

      // Total tests accounted for
      const allTests = Object.values(result.runnerTests).flat();
      expect(new Set(allTests).size).toBe(4);

      // Timing data file created
      expect(fs.existsSync(result.timingDataPath)).toBe(true);
    });
  });
});