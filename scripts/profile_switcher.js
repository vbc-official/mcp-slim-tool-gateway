#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PROFILES_PATH = resolve(SCRIPT_DIR, "..", "templates", "task-profiles.json");

function parseArgs(argv) {
  const opts = {
    input: DEFAULT_PROFILES_PATH,
    profile: null,
    output: null,
    json: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === "--input" || arg === "-i") && argv[i + 1]) {
      opts.input = resolve(argv[i + 1]);
      i += 1;
    } else if ((arg === "--profile" || arg === "-p") && argv[i + 1]) {
      opts.profile = argv[i + 1];
      i += 1;
    } else if ((arg === "--output" || arg === "-o") && argv[i + 1]) {
      opts.output = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (!arg.startsWith("-") && !opts.inputProvided) {
      opts.input = resolve(arg);
      opts.inputProvided = true;
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = readFileSync(opts.input, "utf8");
  const config = JSON.parse(raw);
  const profiles = config.profiles ?? {};
  const profileNames = Object.keys(profiles);

  if (opts.profile) {
    const selected = profiles[opts.profile];
    if (!selected) {
      console.error(
        `Error: unknown profile "${opts.profile}". Available: ${profileNames.join(", ")}`
      );
      process.exitCode = 1;
      return;
    }

    const emitted = {
      profile: opts.profile,
      estimatedTokensPerTurn: selected.estimatedTokensPerTurn ?? null,
      mcpServers: selected.mcpServers ?? {},
    };

    if (opts.output) {
      writeFileSync(opts.output, `${JSON.stringify({ mcpServers: emitted.mcpServers }, null, 2)}\n`, "utf8");
      console.log(`Profile "${opts.profile}" written to ${opts.output}`);
      return;
    }

    console.log(JSON.stringify(emitted, null, 2));
    return;
  }

  if (opts.json) {
    console.log(JSON.stringify({ defaultProfile: config.defaultProfile ?? null, profiles }, null, 2));
    return;
  }

  console.log("=== MCP Task-Scoped Profiles ===");
  console.log(`Source: ${opts.input}`);
  for (const name of profileNames) {
    const p = profiles[name];
    const servers = Object.keys(p.mcpServers ?? {});
    const toolCount = servers.reduce((acc, s) => {
      const allowed = p.mcpServers[s]?.allowedTools;
      return acc + (Array.isArray(allowed) ? allowed.length : 0);
    }, 0);
    console.log(
      `  - ${name} (~${p.estimatedTokensPerTurn ?? "?"} tok/turn, ${servers.length} servers, ${toolCount} scoped tools): ${p.description ?? ""}`
    );
  }
  console.log('Tip: pass "--profile <name>" to emit its scoped mcpServers JSON.');
}

main();
