import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

const ENV_KEYS = [
  "CB_AUTH_FILE",
  "CB_URL",
  "CB_USERNAME",
  "CB_PASSWORD",
  "CB_UNSAFE_SSL",
] as const;

describe("loadConfig", () => {
  let savedEnv: Record<string, string | undefined>;
  let tempDir: string;

  beforeEach(() => {
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    tempDir = mkdtempSync(join(tmpdir(), "cb-config-"));
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = savedEnv[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  function writeAuthFile(content: string): string {
    const filePath = join(tempDir, "cb-auth.json");
    writeFileSync(filePath, content, "utf8");
    return filePath;
  }

  it("loads credentials from environment variables", () => {
    process.env.CB_URL = "http://cb.example.com/cb/api/";
    process.env.CB_USERNAME = "env-user";
    process.env.CB_PASSWORD = "env-pass";

    const config = loadConfig();

    expect(config.baseUrl).toBe("http://cb.example.com/cb/api/v3");
    expect(config.username).toBe("env-user");
    expect(config.password).toBe("env-pass");
    expect(config.unsafeSsl).toBe(false);
  });

  it("loads credentials from the auth config file", () => {
    process.env.CB_AUTH_FILE = writeAuthFile(
      JSON.stringify({
        CB_URL: "http://cb.example.com/cb/api",
        CB_USERNAME: "file-user",
        CB_PASSWORD: "file-pass",
      }),
    );

    const config = loadConfig();

    expect(config.baseUrl).toBe("http://cb.example.com/cb/api/v3");
    expect(config.username).toBe("file-user");
    expect(config.password).toBe("file-pass");
    expect(config.unsafeSsl).toBe(false);
  });

  it("prefers environment variables over the auth config file", () => {
    process.env.CB_AUTH_FILE = writeAuthFile(
      JSON.stringify({
        CB_URL: "http://cb.example.com/cb/api",
        CB_USERNAME: "file-user",
        CB_PASSWORD: "file-pass",
      }),
    );
    process.env.CB_PASSWORD = "env-pass";

    const config = loadConfig();

    expect(config.username).toBe("file-user");
    expect(config.password).toBe("env-pass");
  });

  it("reads CB_UNSAFE_SSL from the auth config file", () => {
    process.env.CB_AUTH_FILE = writeAuthFile(
      JSON.stringify({
        CB_URL: "http://cb.example.com/cb/api",
        CB_USERNAME: "user",
        CB_PASSWORD: "pass",
        CB_UNSAFE_SSL: "true",
      }),
    );

    expect(loadConfig().unsafeSsl).toBe(true);
  });

  it("ignores non-string values in the auth config file", () => {
    process.env.CB_AUTH_FILE = writeAuthFile(
      JSON.stringify({
        CB_URL: "http://cb.example.com/cb/api",
        CB_USERNAME: "user",
        CB_PASSWORD: "pass",
        CB_TIMEOUT: 123,
      }),
    );

    const config = loadConfig();

    expect(config.username).toBe("user");
  });

  it("throws when a required variable is missing", () => {
    process.env.CB_URL = "http://cb.example.com/cb/api";
    process.env.CB_USERNAME = "user";

    expect(() => loadConfig()).toThrow(/CB_PASSWORD/);
  });

  it("throws when the auth config file does not exist", () => {
    process.env.CB_AUTH_FILE = join(tempDir, "missing.json");

    expect(() => loadConfig()).toThrow(/Failed to read the auth config file/);
  });

  it("throws when the auth config file is not valid JSON", () => {
    process.env.CB_AUTH_FILE = writeAuthFile("not json");

    expect(() => loadConfig()).toThrow(/not valid JSON/);
  });

  it("throws when the auth config file is not a JSON object", () => {
    process.env.CB_AUTH_FILE = writeAuthFile(JSON.stringify(["a", "b"]));

    expect(() => loadConfig()).toThrow(/JSON object/);
  });
});
