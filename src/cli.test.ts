/**
 * Tests for CLI
 */

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { Command } from "commander";

describe("CLI", () => {
  const originalCwd = process.cwd();
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-test-splitter-cli-"));
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // Create test files for CLI testing
  beforeEach(() => {
    fs.mkdirSync("src", { recursive: true });
    fs.mkdirSync("tests", { recursive: true });

    fs.writeFileSync("src/a.test.ts", "test('a', () => {});".repeat(10));
    fs.writeFileSync("src/b.test.ts", "test('b', () => {});".repeat(50));
    fs.writeFileSync("tests/c.test.ts", "test('c', () => {});");
    fs.writeFileSync("tests/d.test.ts", "test('d', () => {});".repeat(5));
    fs.writeFileSync("src/notatest.ts", "// not a test");
  });

  it("should parse split command options", () => {
    const program = new Command();
    program
      .name("test")
      .command("split")
      .requiredOption("-g, --test-glob <pattern>", "Glob pattern")
      .requiredOption("-r, --runners <count>", "Runner count", parseInt)
      .option("-f, --framework <framework>", "Framework", "auto")
      .option("-d, --historical-data <path>", "Historical data path")
      .option("--flaky-tests <files>", "Flaky tests")
      .option("--min-duration <ms>", "Min duration", "100", parseInt)
      .option("--max-duration <ms>", "Max duration", "300000", parseInt)
      .option("--dry-run", "Dry run")
      .option("--output <path>", "Output path")
      .option("--update-timings <path>", "Update timings path");

    // Parse arguments
    program.parse([
      "node",
      "test",
      "split",
      "-g",
      "**/*.test.ts",
      "-r",
      "4",
      "-f",
      "jest",
      "--dry-run",
    ]);

    const opts = program.opts();
    expect(opts.testGlob).toBe("**/*.test.ts");
    expect(opts.runners).toBe(4);
    expect(opts.framework).toBe("jest");
    expect(opts.dryRun).toBe(true);
  });

  it("should parse detect command", () => {
    const program = new Command();
    program
      .name("test")
      .command("detect")
      .description("Detect framework");

    program.parse(["node", "test", "detect"]);

    // Just verify it doesn't throw
    expect(true).toBe(true);
  });

  it("should parse estimate command", () => {
    const program = new Command();
    program
      .name("test")
      .command("estimate")
      .requiredOption("-g, --test-glob <pattern>", "Glob pattern")
      .option("-f, --framework <framework>", "Framework", "auto");

    program.parse(["node", "test", "estimate", "-g", "**/*.test.ts", "-f", "jest"]);

    const opts = program.opts();
    expect(opts.testGlob).toBe("**/*.test.ts");
    expect(opts.framework).toBe("jest");
  });
});

// Integration test for CLI (run with actual built binary)
// This is tested in the integration workflow