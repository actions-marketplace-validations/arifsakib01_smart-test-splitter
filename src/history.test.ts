/**
 * Tests for history manager
 */

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { HistoryManager } from "./history";
import { HistoricalTimingData, TestFileTiming, TestFramework, SplitterConfig } from "./types";

describe("HistoryManager", () => {
  const originalCwd = process.cwd();
  let tmpDir: string;
  let dataPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-test-splitter-"));
    process.chdir(tmpDir);
    dataPath = path.join(tmpDir, "timing-data.json");
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe("load/save", () => {
    it("creates empty data when file doesn't exist", async () => {
      const manager = new HistoryManager(dataPath);
      const data = await manager.load();

      expect(data.version).toBe(1);
      expect(data.testFiles).toEqual({});
      expect(data.metadata.framework).toBe("unknown");
    });

    it("loads existing data", async () => {
      const existingData: HistoricalTimingData = {
        version: 1,
        timestamp: Date.now() - 10000,
        testFiles: {
          "test1.test.ts": {
            path: "test1.test.ts",
            durationMs: 1000,
            sizeBytes: 5000,
            importCount: 10,
            runCount: 5,
            lastRun: Date.now() - 10000,
            framework: "jest",
          },
        },
        metadata: {
          framework: "jest",
          runnerCount: 4,
          totalDurationMs: 1000,
        },
      };

      fs.writeFileSync(dataPath, JSON.stringify(existingData, null, 2));

      const manager = new HistoryManager(dataPath);
      const data = await manager.load();

      expect(data.testFiles["test1.test.ts"]).toBeDefined();
      expect(data.testFiles["test1.test.ts"].durationMs).toBe(1000);
    });

    it("saves data to file", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();
      await manager.save();

      expect(fs.existsSync(dataPath)).toBe(true);

      const saved = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
      expect(saved.version).toBe(1);
    });

    it("handles version mismatch", async () => {
      const oldData = {
        version: 0,
        timestamp: Date.now(),
        testFiles: {},
        metadata: { framework: "jest", runnerCount: 4, totalDurationMs: 0 },
      };

      fs.writeFileSync(dataPath, JSON.stringify(oldData));

      const manager = new HistoryManager(dataPath);
      const data = await manager.load();

      expect(data.version).toBe(1);
      expect(data.testFiles).toEqual({});
    });
  });

  describe("updateTiming", () => {
    it("creates new timing entry", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      manager.updateTiming(
        {
          path: "test1.test.ts",
          framework: "jest",
          estimatedDurationMs: 1000,
          sizeBytes: 5000,
          importCount: 10,
          isFlaky: false,
        },
        1500
      );

      const timing = manager.getTiming("test1.test.ts");
      expect(timing).toBeDefined();
      expect(timing!.durationMs).toBe(1500);
      expect(timing!.runCount).toBe(1);
    });

    it("updates existing timing with EMA", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      // First run
      manager.updateTiming(
        {
          path: "test1.test.ts",
          framework: "jest",
          estimatedDurationMs: 1000,
          sizeBytes: 5000,
          importCount: 10,
          isFlaky: false,
        },
        1000
      );

      // Second run - should use EMA (alpha=0.3)
      // new = 0.3 * 2000 + 0.7 * 1000 = 1300
      manager.updateTiming(
        {
          path: "test1.test.ts",
          framework: "jest",
          estimatedDurationMs: 1000,
          sizeBytes: 5000,
          importCount: 10,
          isFlaky: false,
        },
        2000
      );

      const timing = manager.getTiming("test1.test.ts");
      expect(timing!.runCount).toBe(2);
      // EMA: 0.3 * 2000 + 0.7 * 1000 = 1300
      expect(timing!.durationMs).toBe(1300);
    });

    it("respects min/max duration bounds", async () => {
      const config: Partial<SplitterConfig> = { minDurationMs: 100, maxDurationMs: 5000 };
      const manager = new HistoryManager(dataPath, config);
      await manager.load();

      // Try to set very low duration
      manager.updateTiming(
        {
          path: "test1.test.ts",
          framework: "jest",
          estimatedDurationMs: 1000,
          sizeBytes: 5000,
          importCount: 10,
          isFlaky: false,
        },
        10
      );

      let timing = manager.getTiming("test1.test.ts");
      expect(timing!.durationMs).toBe(100); // clamped to min

      // Try to set very high duration
      manager.updateTiming(
        {
          path: "test1.test.ts",
          framework: "jest",
          estimatedDurationMs: 1000,
          sizeBytes: 5000,
          importCount: 10,
          isFlaky: false,
        },
        100000
      );

      timing = manager.getTiming("test1.test.ts");
      expect(timing!.durationMs).toBe(5000); // clamped to max
    });
  });

  describe("updateMultiple", () => {
    it("updates multiple timings at once", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      // Pre-populate
      manager.updateTiming(
        { path: "test1.test.ts", framework: "jest", estimatedDurationMs: 1000, sizeBytes: 1000, importCount: 5, isFlaky: false },
        1000
      );
      manager.updateTiming(
        { path: "test2.test.ts", framework: "jest", estimatedDurationMs: 2000, sizeBytes: 2000, importCount: 10, isFlaky: false },
        2000
      );

      const actualTimings = new Map<string, number>([
        ["test1.test.ts", 1500],
        ["test2.test.ts", 2500],
      ]);

      manager.updateMultiple(actualTimings, "jest", 4);

      const t1 = manager.getTiming("test1.test.ts");
      const t2 = manager.getTiming("test2.test.ts");

      expect(t1!.runCount).toBe(2);
      expect(t2!.runCount).toBe(2);
      // EMA updates
      expect(t1!.durationMs).toBe(1150); // 0.3*1500 + 0.7*1000
      expect(t2!.durationMs).toBe(2150); // 0.3*2500 + 0.7*2000
    });
  });

  describe("prune", () => {
    it("removes old timing entries", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      const now = Date.now();
      const oldTime = now - 40 * 24 * 60 * 60 * 1000; // 40 days ago

      // Add old entry
      const oldEntry: TestFileTiming = {
        path: "old.test.ts",
        durationMs: 1000,
        sizeBytes: 1000,
        importCount: 5,
        runCount: 1,
        lastRun: oldTime,
        framework: "jest",
      };
      manager.getAllTimings()["old.test.ts"] = oldEntry;

      // Add recent entry
      manager.updateTiming(
        { path: "new.test.ts", framework: "jest", estimatedDurationMs: 1000, sizeBytes: 1000, importCount: 5, isFlaky: false },
        1000
      );

      const pruned = manager.prune(30); // 30 days max age

      expect(pruned).toBe(1);
      expect(manager.getTiming("old.test.ts")).toBeUndefined();
      expect(manager.getTiming("new.test.ts")).toBeDefined();
    });
  });

  describe("generateCacheKey", () => {
    it("generates consistent cache key", () => {
      const testFiles = [
        { path: "a.test.ts", framework: "jest", estimatedDurationMs: 100, sizeBytes: 1000, importCount: 5, isFlaky: false },
        { path: "b.test.ts", framework: "jest", estimatedDurationMs: 200, sizeBytes: 2000, importCount: 10, isFlaky: false },
      ];

      const key1 = HistoryManager.generateCacheKey(testFiles);
      const key2 = HistoryManager.generateCacheKey(testFiles);

      expect(key1).toBe(key2);
      expect(key1.length).toBe(16);
    });

    it("generates different keys for different files", () => {
      const testFiles1 = [
        { path: "a.test.ts", framework: "jest", estimatedDurationMs: 100, sizeBytes: 1000, importCount: 5, isFlaky: false },
      ];
      const testFiles2 = [
        { path: "b.test.ts", framework: "jest", estimatedDurationMs: 100, sizeBytes: 1000, importCount: 5, isFlaky: false },
      ];

      const key1 = HistoryManager.generateCacheKey(testFiles1);
      const key2 = HistoryManager.generateCacheKey(testFiles2);

      expect(key1).not.toBe(key2);
    });
  });

  describe("import/export", () => {
    it("exports current data", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      manager.updateTiming(
        { path: "test1.test.ts", framework: "jest", estimatedDurationMs: 1000, sizeBytes: 1000, importCount: 5, isFlaky: false },
        1000
      );

      const exported = manager.export();
      expect(exported).toBeDefined();
      expect(exported!.testFiles["test1.test.ts"]).toBeDefined();
    });

    it("imports valid data", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      const importData: HistoricalTimingData = {
        version: 1,
        timestamp: Date.now(),
        testFiles: {
          "imported.test.ts": {
            path: "imported.test.ts",
            durationMs: 5000,
            sizeBytes: 10000,
            importCount: 20,
            runCount: 10,
            lastRun: Date.now(),
            framework: "jest",
          },
        },
        metadata: { framework: "jest", runnerCount: 4, totalDurationMs: 5000 },
      };

      manager.import(importData);

      const timing = manager.getTiming("imported.test.ts");
      expect(timing).toBeDefined();
      expect(timing!.durationMs).toBe(5000);
    });

    it("rejects invalid version on import", async () => {
      const manager = new HistoryManager(dataPath);
      await manager.load();

      const importData = {
        version: 999,
        timestamp: Date.now(),
        testFiles: {},
        metadata: { framework: "jest", runnerCount: 4, totalDurationMs: 0 },
      };

      manager.import(importData as HistoricalTimingData);

      // Should not have imported
      expect(manager.getAllTimings()).toEqual({});
    });
  });
});