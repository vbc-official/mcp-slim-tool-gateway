---
name: mcp-slim-tool-gateway
description: Use when auditing bloated MCP tool JSON schemas, minifying tool definitions to cut per-turn token cost by 70-90%, or switching task-scoped MCP server profiles. | Kích hoạt khi cần kiểm toán schema JSON của MCP server, thu gọn định nghĩa công cụ để tiết kiệm 70-90% token mỗi lượt, hoặc chuyển profile MCP theo tác vụ.
---

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the same language as the user's request (English or Vietnamese with proper diacritics). Keep JSON keys, CLI flags, and schema identifiers in English.

# MCP Slim Tool Gateway

Audit, minify, and scope Model Context Protocol (MCP) tool definitions so bloated server schemas do not drain your LLM context window on every conversation turn.

## Core Capabilities

1. **Token Bloat Auditor (`scripts/mcp_token_auditor.py`)**
   - Measures per-server and per-tool JSON Schema token cost incurred on **every turn** (plus multi-turn projections).
   - Flags verbose tool/property descriptions, embedded `examples`, and duplicate or near-duplicate `inputSchema` signatures.
   - Run: `python3 scripts/mcp_token_auditor.py --input templates/sample-bloated-mcp-tools.json`

2. **Schema Minifier (`scripts/schema_minifier.ts`)**
   - Node 26 native TypeScript (ESM type-stripping compatible) minifier.
   - Strips redundant prose, `examples`, `$comment`, and `title` noise while preserving 100% of `type`, `required`, `enum`, and parameter names.
   - Run: `node scripts/schema_minifier.ts --input templates/sample-bloated-mcp-tools.json`

3. **Task-Scoped Profile Switcher (`scripts/profile_switcher.js`)**
   - Emits lean, task-scoped `mcpServers` configs for `minimal`, `frontend`, `backend`, `devops`, and `vn-enterprise`.
   - Run: `node scripts/profile_switcher.js --input templates/task-profiles.json --profile minimal`

## References

- [MCP Schema Bloat Guide](references/mcp-schema-bloat-guide.md)
- [Lazy Tool Loading Patterns](references/lazy-tool-loading-patterns.md)
