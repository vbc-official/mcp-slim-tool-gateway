# Lazy Tool Loading & Task-Scoped Profiles / Tải công cụ theo ngữ cảnh

## Pattern 1: Task-Scoped MCP Profiles

Instead of loading all MCP servers globally (GitHub + Postgres + Kubernetes + Browser + ERP), emit a scoped `mcpServers` config matching the current task:

| Profile | Target Workload | Typical Budget |
| :--- | :--- | :--- |
| `minimal` | Quick file inspection & read-only triage | ~650 tok/turn |
| `frontend` | UI/UX, React/Next.js, Chrome DevTools | ~2,400 tok/turn |
| `backend` | SQL analytics, API, GitHub PRs | ~2,800 tok/turn |
| `devops` | Kubernetes logs, pod events, CI/CD | ~2,100 tok/turn |
| `vn-enterprise` | Vietnam e-Invoice (ND-123/TT-78), ERP | ~1,950 tok/turn |

## Pattern 2: Allowlist Scoping (`allowedTools`)

Even within a single MCP server (such as GitHub or Postgres), an agent rarely needs all 30-50 exposed tools. Restricting `allowedTools` to the 2-4 tools required for the active workflow cuts schema overhead by 70-90% without losing capability.

## Pattern 3: Two-Stage Gateway Discovery

1. Start sessions with the `minimal` profile.
2. Audit active `mcp_config.json` with `scripts/mcp_token_auditor.py`.
3. Switch to `frontend`, `backend`, `devops`, or `vn-enterprise` via `scripts/profile_switcher.js` only when the task enters that domain.
