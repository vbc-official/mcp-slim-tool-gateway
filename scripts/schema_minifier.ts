#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface JsonSchemaNode {
  type?: string | string[];
  description?: string;
  properties?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode | JsonSchemaNode[];
  required?: string[];
  enum?: unknown[];
  additionalProperties?: boolean | JsonSchemaNode;
  format?: string;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  [key: string]: unknown;
}

interface McpTool {
  name: string;
  description?: string;
  inputSchema?: JsonSchemaNode;
  [key: string]: unknown;
}

interface McpServerEntry {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  tools?: McpTool[];
  [key: string]: unknown;
}

interface McpPayload {
  mcpServers?: Record<string, McpServerEntry>;
  tools?: McpTool[];
  [key: string]: unknown;
}

interface CliArgs {
  input: string;
  output: string | null;
  maxDesc: number;
  json: boolean;
}

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv: string[]): CliArgs {
  let input = "";
  let output: string | null = null;
  let maxDesc = 64;
  let json = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === "--input" || arg === "-i") && argv[i + 1]) {
      input = argv[i + 1];
      i += 1;
    } else if ((arg === "--output" || arg === "-o") && argv[i + 1]) {
      output = argv[i + 1];
      i += 1;
    } else if (arg === "--max-desc" && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        maxDesc = parsed;
      }
      i += 1;
    } else if (arg === "--json") {
      json = true;
    }
  }

  if (!input) {
    input = resolve(SCRIPT_DIR, "..", "templates", "sample-bloated-mcp-tools.json");
  }
  return { input, output, maxDesc, json };
}

function estimateTokens(value: unknown): number {
  const compact = JSON.stringify(value);
  return Math.max(1, Math.round(compact.length / 3.8));
}

function trimDescription(raw: string | undefined, maxChars: number): string | undefined {
  if (!raw) {
    return undefined;
  }
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }
  const firstSentence = normalized.split(/(?<=[.!?])\s+/)[0] ?? normalized;
  const candidate = firstSentence.length <= maxChars ? firstSentence : normalized.slice(0, maxChars).trimEnd();
  return candidate.endsWith(".") ? candidate : `${candidate}.`;
}

function minifySchemaNode(node: JsonSchemaNode): JsonSchemaNode {
  const result: JsonSchemaNode = {};

  if (node.type !== undefined) {
    result.type = node.type;
  }
  if (node.enum !== undefined) {
    result.enum = node.enum;
  }
  if (node.format !== undefined) {
    result.format = node.format;
  }
  if (node.minimum !== undefined) {
    result.minimum = node.minimum;
  }
  if (node.maximum !== undefined) {
    result.maximum = node.maximum;
  }
  if (node.pattern !== undefined) {
    result.pattern = node.pattern;
  }
  if (node.required !== undefined) {
    result.required = node.required;
  }
  if (node.additionalProperties !== undefined) {
    result.additionalProperties =
      typeof node.additionalProperties === "object" && node.additionalProperties !== null
        ? minifySchemaNode(node.additionalProperties)
        : node.additionalProperties;
  }
  if (node.properties && typeof node.properties === "object") {
    const cleanProps: Record<string, JsonSchemaNode> = {};
    for (const [propName, propVal] of Object.entries(node.properties)) {
      cleanProps[propName] = minifySchemaNode(propVal);
    }
    result.properties = cleanProps;
  }
  if (node.items !== undefined) {
    result.items = Array.isArray(node.items)
      ? node.items.map((item) => minifySchemaNode(item))
      : minifySchemaNode(node.items);
  }

  return result;
}

function minifyTool(tool: McpTool, maxDesc: number): McpTool {
  const slim: McpTool = {
    name: tool.name,
  };
  const desc = trimDescription(tool.description, maxDesc);
  if (desc) {
    slim.description = desc;
  }
  if (tool.inputSchema) {
    slim.inputSchema = minifySchemaNode(tool.inputSchema);
  }
  return slim;
}

function minifyPayload(payload: McpPayload, maxDesc: number): McpPayload {
  const clone: McpPayload = {};
  if (payload.mcpServers && typeof payload.mcpServers === "object") {
    const servers: Record<string, McpServerEntry> = {};
    for (const [srvName, srv] of Object.entries(payload.mcpServers)) {
      const nextSrv: McpServerEntry = { ...srv };
      if (Array.isArray(srv.tools)) {
        nextSrv.tools = srv.tools.map((t) => minifyTool(t, maxDesc));
      }
      servers[srvName] = nextSrv;
    }
    clone.mcpServers = servers;
  } else if (Array.isArray(payload.tools)) {
    clone.tools = payload.tools.map((t) => minifyTool(t, maxDesc));
  }
  return clone;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = resolve(args.input);
  const rawContent = readFileSync(inputPath, "utf8");
  const parsed = JSON.parse(rawContent) as McpPayload;

  const beforeTokens = estimateTokens(parsed);
  const beforeBytes = Buffer.byteLength(JSON.stringify(parsed), "utf8");

  const minified = minifyPayload(parsed, args.maxDesc);
  const afterTokens = estimateTokens(minified);
  const afterBytes = Buffer.byteLength(JSON.stringify(minified), "utf8");

  const savedTokens = Math.max(0, beforeTokens - afterTokens);
  const savedPct = beforeTokens > 0 ? Number(((savedTokens / beforeTokens) * 100).toFixed(1)) : 0;

  if (args.output) {
    const outputPath = resolve(args.output);
    writeFileSync(outputPath, `${JSON.stringify(minified, null, 2)}\n`, "utf8");
  }

  const stats = {
    input: inputPath,
    output: args.output ? resolve(args.output) : null,
    beforeBytes,
    afterBytes,
    beforeTokensPerTurn: beforeTokens,
    afterTokensPerTurn: afterTokens,
    savedTokensPerTurn: savedTokens,
    savedPercent: savedPct,
    projected20TurnSavings: savedTokens * 20,
  };

  if (args.json) {
    console.log(JSON.stringify({ stats, minified }, null, 2));
    return;
  }

  console.log("=== MCP Schema Minifier Report ===");
  console.log(`Input: ${stats.input}`);
  console.log(`Payload size: ${stats.beforeBytes} B -> ${stats.afterBytes} B`);
  console.log(
    `Tokens/turn: ${stats.beforeTokensPerTurn} -> ${stats.afterTokensPerTurn} (saved ${stats.savedTokensPerTurn} tok/turn, ${stats.savedPercent}%)`
  );
  console.log(`Projected 20-turn savings: ${stats.projected20TurnSavings} tokens`);
  if (stats.output) {
    console.log(`Minified schema written to: ${stats.output}`);
  }
}

main();
