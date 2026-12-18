# MCP Schema Bloat Guide / Hướng dẫn nhận diện phình schema MCP

## Why MCP Tool Schemas Drain Context Every Turn

Every Model Context Protocol (MCP) server registered in an agent session injects its full `tools/list` JSON Schema into the system/tool-definition prompt on **every single conversation turn**. Unlike user messages or tool outputs that appear once, tool schemas are re-sent repeatedly across 10-50+ turns.

- **Per-turn multiplication:** A 6,000-token MCP toolset across 25 turns consumes **150,000 input tokens** before the agent even reads a single source file.
- **Common bloat sources:**
  1. **Multi-paragraph tool descriptions:** Redundant usage tutorials, warnings, and examples embedded in `description`.
  2. **Verbose property prose:** Explaining obvious parameter names such as `owner`, `repo`, or `namespace` in 30-50 words each.
  3. **Embedded `examples` arrays:** Large sample payloads duplicated across every property.
  4. **Duplicate schemas:** Similar CRUD tools repeating identical `inputSchema` blocks without scoping.

## Safe Minification Rules / Quy tắc thu gọn an toàn

When running `scripts/schema_minifier.ts`, preserve structural validation contracts while stripping non-functional prose:

1. **Always preserve:** `name`, `type`, `required`, `enum`, `properties` keys, `items`, `additionalProperties`, `format`, `minimum`, `maximum`, `pattern`.
2. **Safe to strip:** Property-level `examples`, `example`, `$comment`, `title`, and verbose property `description` prose.
3. **Safe to trim:** Top-level tool `description` capped to a concise single-sentence summary (default 64 chars).
