import { readFileSync } from "node:fs";

export interface Config {
  baseUrl: string;
  username: string;
  password: string;
  unsafeSsl: boolean;
}

/**
 * Loads extra environment variables from the JSON file referenced by
 * CB_AUTH_FILE. Real environment variables take precedence over file values.
 */
function loadAuthFileVars(): Record<string, string> {
  const authFilePath = process.env.CB_AUTH_FILE;
  if (!authFilePath) {
    return {};
  }

  let raw: string;
  try {
    raw = readFileSync(authFilePath, "utf8");
  } catch (error) {
    throw new Error(
      `Failed to read the auth config file referenced by CB_AUTH_FILE: ${authFilePath} ` +
        `(${(error as Error).message})`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      `The auth config file referenced by CB_AUTH_FILE is not valid JSON: ${authFilePath}`,
    );
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(
      `The auth config file referenced by CB_AUTH_FILE must contain a JSON object: ${authFilePath}`,
    );
  }

  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "string") {
      vars[key] = value;
    }
  }
  return vars;
}

function requireEnv(name: string, authFileVars: Record<string, string>): string {
  const value = process.env[name] ?? authFileVars[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Set it as an environment variable or in the auth config file (CB_AUTH_FILE).`,
    );
  }
  return value;
}

export function loadConfig(): Config {
  const authFileVars = loadAuthFileVars();

  const host = requireEnv("CB_URL", authFileVars);
  const username = requireEnv("CB_USERNAME", authFileVars);
  const password = requireEnv("CB_PASSWORD", authFileVars);

  const unsafeSsl =
    (process.env.CB_UNSAFE_SSL ?? authFileVars.CB_UNSAFE_SSL) === "true";

  const baseUrl = `${host.replace(/\/$/, "")}/v3`;

  return { baseUrl, username, password, unsafeSsl };
}
