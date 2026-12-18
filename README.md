<p align="center">
  <img src="assets/icon.svg" alt="MCP Slim Tool Gateway" width="96" height="96" />
</p>

# MCP Slim Tool Gateway

**Save 70-90% of system/schema tokens from bloated MCP servers & tool definitions.**  
**Tiết kiệm 70-90% token hệ thống và schema từ các MCP server cồng kềnh.**

---

## English Overview

Every Model Context Protocol (MCP) server you connect injects its full `tools/list` JSON Schema into the prompt on **every single conversation turn**. Across a 20-turn coding session, verbose descriptions, property examples, and unused tools quietly burn tens of thousands of input tokens.

**MCP Slim Tool Gateway** gives you three zero-dependency tools to reclaim your context window:

1. **Token Bloat Auditor (`scripts/mcp_token_auditor.py`)** - Python 3.12 stdlib CLI that audits `mcp_config.json` or `tools/list` JSON, measures per-server and per-tool token overhead per turn, and flags verbose descriptions and duplicate schemas.
2. **Schema Minifier (`scripts/schema_minifier.ts`)** - Node 26 native TypeScript (ESM type-stripping) CLI that strips redundant prose and property `examples` while preserving 100% of `type`, `required`, `enum`, and parameter names.
3. **Task-Scoped Profile Switcher (`scripts/profile_switcher.js`)** - Node.js CLI that emits focused `mcpServers` configs (`minimal`, `frontend`, `backend`, `devops`, `vn-enterprise`) so only relevant tools are loaded.

### Quick Start

```bash
# 1. Audit per-turn MCP schema token cost
python3 scripts/mcp_token_auditor.py --input templates/sample-bloated-mcp-tools.json

# 2. Minify schemas and measure token savings
node scripts/schema_minifier.ts --input templates/sample-bloated-mcp-tools.json

# 3. List or emit task-scoped MCP profiles
node scripts/profile_switcher.js --input templates/task-profiles.json
node scripts/profile_switcher.js --input templates/task-profiles.json --profile vn-enterprise
```

On Windows PowerShell:

```powershell
.\scripts\Invoke-McpSlim.ps1 -Action audit
.\scripts\Invoke-McpSlim.ps1 -Action minify
.\scripts\Invoke-McpSlim.ps1 -Action profile -Profile vn-enterprise
```

---

## Tổng quan Tiếng Việt

Mỗi MCP server được kết nối sẽ chèn toàn bộ JSON Schema của `tools/list` vào system prompt ở **mỗi lượt hội thoại**. Trong một phiên làm việc 20 lượt, các mô tả dài dòng, ví dụ dư thừa và những công cụ không dùng tới sẽ tiêu tốn hàng chục nghìn token đầu vào.

**MCP Slim Tool Gateway** cung cấp bộ công cụ gọn nhẹ không phụ thuộc thư viện ngoài:

- **Kiểm toán Token (`scripts/mcp_token_auditor.py`):** Đo chi phí token theo từng server, từng tool trên mỗi lượt, đồng thời cảnh báo mô tả quá dài và schema trùng lặp.
- **Thu gọn Schema (`scripts/schema_minifier.ts`):** Loại bỏ văn bản mô tả thừa và `examples` nhưng giữ nguyên 100% `type`, `required`, `enum` và tên tham số.
- **Chuyển Profile theo tác vụ (`scripts/profile_switcher.js`):** Xuất cấu hình `mcpServers` tinh gọn cho từng ngữ cảnh (`minimal`, `frontend`, `backend`, `devops`, `vn-enterprise`).

## Repository Structure

- `scripts/mcp_token_auditor.py` - Python 3.12 stdlib MCP token auditor
- `scripts/schema_minifier.ts` - Node 26 ESM TypeScript schema minifier
- `scripts/profile_switcher.js` - Node.js task-scoped profile switcher
- `scripts/run_mcp_slim.sh` - POSIX Bash wrapper
- `scripts/Invoke-McpSlim.ps1` - Windows PowerShell wrapper
- `templates/sample-bloated-mcp-tools.json` - Sample multi-server bloated MCP tools payload
- `templates/task-profiles.json` - Ready-to-use `minimal`, `frontend`, `backend`, `devops`, `vn-enterprise` profiles
- `references/mcp-schema-bloat-guide.md` - Deep dive into MCP schema bloat and safe minification
- `references/lazy-tool-loading-patterns.md` - Lazy loading & `allowedTools` scoping patterns

## License

MIT License - Copyright (c) 2026 VBC
