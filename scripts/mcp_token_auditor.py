#!/usr/bin/env python3
"""Audit MCP tool JSON schemas for per-turn token bloat and duplicate schemas."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any


def estimate_tokens(obj: Any) -> int:
    """Estimate LLM token count for a JSON-serializable object (~3.8 chars/token)."""
    serialized = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return max(1, round(len(serialized) / 3.8))


def schema_signature(input_schema: dict[str, Any]) -> str:
    """Build a canonical structural signature from parameter names, types, and required fields."""
    props = input_schema.get("properties")
    if not isinstance(props, dict):
        return "empty"
    parts: list[str] = []
    for key in sorted(props.keys()):
        val = props[key]
        ptype = val.get("type", "any") if isinstance(val, dict) else "any"
        penum = ",".join(map(str, val.get("enum", []))) if isinstance(val, dict) else ""
        parts.append(f"{key}:{ptype}:{penum}")
    req = ",".join(sorted(map(str, input_schema.get("required", []))))
    raw = "|".join(parts) + f"#req={req}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:12]


def extract_servers(data: Any) -> dict[str, list[dict[str, Any]]]:
    """Normalize supported MCP config / tool list payloads into server -> tools."""
    servers: dict[str, list[dict[str, Any]]] = {}
    if isinstance(data, list):
        servers["default"] = [t for t in data if isinstance(t, dict)]
        return servers
    if not isinstance(data, dict):
        return servers

    if isinstance(data.get("mcpServers"), dict):
        for srv_name, srv_cfg in data["mcpServers"].items():
            if not isinstance(srv_cfg, dict):
                continue
            tools = srv_cfg.get("tools", [])
            if isinstance(tools, list):
                servers[srv_name] = [t for t in tools if isinstance(t, dict)]
            else:
                servers[srv_name] = []
    elif isinstance(data.get("tools"), list):
        servers["default"] = [t for t in data["tools"] if isinstance(t, dict)]
    return servers


def audit_tools(
    data: Any, turns: int = 20, desc_threshold: int = 140
) -> dict[str, Any]:
    """Audit servers and tools for token cost, verbose prose, and duplicate schemas."""
    servers = extract_servers(data)
    server_reports: list[dict[str, Any]] = []
    sig_index: dict[str, list[str]] = defaultdict(list)

    total_tokens_per_turn = 0
    total_tools = 0
    verbose_flags: list[dict[str, Any]] = []

    for srv_name, tools in servers.items():
        srv_tokens = 0
        tool_reports: list[dict[str, Any]] = []

        for tool in tools:
            name = str(tool.get("name", "<unnamed>"))
            desc = str(tool.get("description", ""))
            input_schema = tool.get("inputSchema")
            if not isinstance(input_schema, dict):
                input_schema = {}

            tokens = estimate_tokens(tool)
            srv_tokens += tokens
            total_tools += 1

            sig = schema_signature(input_schema)
            if sig != "empty":
                sig_index[sig].append(f"{srv_name}:{name}")

            props = input_schema.get("properties", {})
            example_count = 0
            verbose_props = 0
            if isinstance(props, dict):
                for pval in props.values():
                    if isinstance(pval, dict):
                        if "examples" in pval or "example" in pval:
                            example_count += 1
                        if len(str(pval.get("description", ""))) > 90:
                            verbose_props += 1

            is_verbose = len(desc) > desc_threshold or example_count > 0 or verbose_props > 0
            if is_verbose:
                verbose_flags.append(
                    {
                        "server": srv_name,
                        "tool": name,
                        "descChars": len(desc),
                        "exampleProps": example_count,
                        "verboseProps": verbose_props,
                        "tokensPerTurn": tokens,
                    }
                )

            tool_reports.append(
                {
                    "name": name,
                    "tokensPerTurn": tokens,
                    "descChars": len(desc),
                    "schemaSignature": sig,
                    "verbose": is_verbose,
                }
            )

        total_tokens_per_turn += srv_tokens
        server_reports.append(
            {
                "server": srv_name,
                "toolCount": len(tools),
                "tokensPerTurn": srv_tokens,
                "tokensOverTurns": srv_tokens * turns,
                "tools": tool_reports,
            }
        )

    duplicate_groups = [
        {"signature": sig, "tools": members}
        for sig, members in sig_index.items()
        if len(members) > 1
    ]

    return {
        "summary": {
            "serverCount": len(servers),
            "toolCount": total_tools,
            "tokensPerTurn": total_tokens_per_turn,
            "turnsProjected": turns,
            "totalTokensProjected": total_tokens_per_turn * turns,
            "verboseToolCount": len(verbose_flags),
            "duplicateSchemaGroupCount": len(duplicate_groups),
        },
        "servers": server_reports,
        "verboseFlags": verbose_flags,
        "duplicateSchemas": duplicate_groups,
    }


def format_text(report: dict[str, Any]) -> str:
    """Render a concise human-readable audit report."""
    s = report["summary"]
    lines = [
        "=== MCP Token Auditor Report ===",
        f"Servers: {s['serverCount']} | Tools: {s['toolCount']}",
        f"Per-turn schema cost: {s['tokensPerTurn']} tokens/turn",
        f"Projected {s['turnsProjected']}-turn cost: {s['totalTokensProjected']} tokens",
        f"Verbose tools flagged: {s['verboseToolCount']} | Duplicate schema groups: {s['duplicateSchemaGroupCount']}",
        "",
        "Per-Server Breakdown:",
    ]
    for srv in report["servers"]:
        lines.append(
            f"  - {srv['server']}: {srv['toolCount']} tools, {srv['tokensPerTurn']} tok/turn ({srv['tokensOverTurns']} tok/{s['turnsProjected']}t)"
        )
        for tool in srv["tools"]:
            flag = " [VERBOSE]" if tool["verbose"] else ""
            lines.append(
                f"      * {tool['name']}: {tool['tokensPerTurn']} tok/turn (desc={tool['descChars']} chars){flag}"
            )

    if report["duplicateSchemas"]:
        lines.append("")
        lines.append("Duplicate / Near-Duplicate Schemas:")
        for grp in report["duplicateSchemas"]:
            lines.append(f"  - [{grp['signature']}] {', '.join(grp['tools'])}")

    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Audit MCP tool JSON schemas for per-turn token cost and bloat."
    )
    parser.add_argument(
        "--input",
        "-i",
        required=True,
        help="Path to MCP tools JSON or mcp_config.json file.",
    )
    parser.add_argument(
        "--turns",
        "-t",
        type=int,
        default=20,
        help="Number of conversation turns to project cumulative token cost (default: 20).",
    )
    parser.add_argument(
        "--desc-threshold",
        type=int,
        default=140,
        help="Character length threshold to flag verbose tool descriptions (default: 140).",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json"),
        default="text",
        help="Output format (default: text).",
    )
    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.is_file():
        print(f"Error: input file not found: {input_path}", file=sys.stderr)
        return 1

    with input_path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)

    report = audit_tools(data, turns=args.turns, desc_threshold=args.desc_threshold)
    if args.format == "json":
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(format_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
