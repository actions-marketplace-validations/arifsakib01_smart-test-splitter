/**
 * Tests for framework detector
 */

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { detectFramework, getTestGlobForFramework } from "./detector";

describe("detector", () => {
  const originalCwd = process.cwd();

  beforeEach(() => {
    // Create a temporary directory for testing
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-test-splitter-"));
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
  });

  describe("getTestGlobForFramework", () => {
    it("returns correct glob for jest", () => {
      expect(getTestGlobForFramework("jest")).toBe("**/*.test.{js,ts,tsx,jsx}");
    });

    it("returns correct glob for vitest", () => {
      expect(getTestGlobForFramework("vitest")).toBe("**/*.test.{js,ts,tsx,jsx}");
    });

    it("returns correct glob for playwright", () => {
      expect(getTestGlobForFramework("playwright")).toBe("**/*.spec.{js,ts,tsx,jsx}");
    });

    it("returns correct glob for cypress", () => {
      expect(getTestGlobForFramework("cypress")).toBe("**/*.cy.{js,ts,tsx,jsx}");
    });

    it("returns correct glob for pytest", () => {
      expect(getTestGlobForFramework("pytest")).toBe("**/test_*.py");
    });

    it("returns correct glob for go-test", () => {
      expect(getTestGlobForFramework("go-test")).toBe("**/*_test.go");
    });

    it("returns correct glob for cargo-test", () => {
      expect(getTestGlobForFramework("cargo-test")).toBe("**/tests/*.rs");
    });

    it("returns fallback glob for unknown", () => {
      expect(getTestGlobForFramework("unknown")).toBe("**/*.test.{js,ts,tsx,jsx,py,go,rs}");
    });
  });

  describe("detectFramework", () => {
    it("detects jest from package.json", () => {
      fs.writeFileSync(
        "package.json",
        JSON.stringify({
          devDependencies: { jest: "^29.0.0", "@types/jest": "^29.0.0" },
        })
      );
      fs.writeFileSync("test.test.ts", "test('foo', () => {});");

      const result = detectFramework();
      expect(result.framework).toBe("jest");
      expect(result.confidence).toBeGreaterThan(0);
    });

    it("detects vitest from package.json", () => {
      fs.writeFileSync(
        "package.json",
        JSON.stringify({
          devDependencies: { vitest: "^1.0.0" },
        })
      );
      fs.writeFileSync("test.test.ts", "test('foo', () => {});");

      const result = detectFramework();
      expect(result.framework).toBe("vitest");
    });

    it("detects playwright from package.json", () => {
      fs.writeFileSync(
        "package.json",
        JSON.stringify({
          devDependencies: { "@playwright/test": "^1.40.0" },
        })
      );
      fs.writeFileSync("test.spec.ts", "test('foo', () => {});");

      const result = detectFramework();
      expect(result.framework).toBe("playwright");
    });

    it("detects cypress from package.json", () => {
      fs.writeFileSync(
        "package.json",
        JSON.stringify({
          devDependencies: { cypress: "^13.0.0" },
        })
      );
      fs.writeFileSync("test.cy.ts", "it('foo', () => {});");

      const result = detectFramework();
      expect(result.framework).toBe("cypress");
    });

    it("detects pytest from pyproject.toml", () => {
      fs.writeFileSync(
        "pyproject.toml",
        `[tool.pytest.ini_options]
testpaths = ["tests"]`
      );
      fs.writeFileSync("test_foo.py", "def test_foo(): pass");

      const result = detectFramework();
      expect(result.framework).toBe("pytest");
    });

    it("detects go-test from go.mod", () => {
      fs.writeFileSync("go.mod", "module example\n\ngo 1.21");
      fs.writeFileSync("foo_test.go", "package main\n\nimport \"testing\"\n\nfunc TestFoo(t *testing.T) {}");

      const result = detectFramework();
      expect(result.framework).toBe("go-test");
    });

    it("detects cargo-test from Cargo.toml", () => {
      fs.writeFileSync(
        "Cargo.toml",
        `[package]
name = "example"
version = "0.1.0"
edition = "2021"`
      );
      fs.mkdirSync("tests", { recursive: true });
      fs.writeFileSync("tests/integration_test.rs", "#[test]\nfn test_foo() {}");

      const result = detectFramework();
      expect(result.framework).toBe("cargo-test");
    });

    it("returns unknown for empty directory", () => {
      const result = detectFramework();
      expect(result.framework).toBe("unknown");
      expect(result.confidence).toBe(0);
    });
  });
});