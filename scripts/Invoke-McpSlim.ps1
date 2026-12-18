<#
.SYNOPSIS
    Run MCP Slim Tool Gateway workflows (audit, minify, or profile switch).
.DESCRIPTION
    Wrapper for mcp_token_auditor.py, schema_minifier.ts, and profile_switcher.js
    to measure and reduce MCP JSON schema token overhead on every conversation turn.
.PARAMETER Action
    Workflow action: audit, minify, or profile.
.PARAMETER InputPath
    Path to the MCP tools JSON or task profiles JSON file.
.PARAMETER Profile
    Task-scoped profile name when Action is profile (minimal, frontend, backend, devops, vn-enterprise).
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet("audit", "minify", "profile")]
    [string]$Action = "audit",

    [Parameter(Position = 1)]
    [string]$InputPath = "",

    [Parameter(Position = 2)]
    [string]$Profile = "minimal"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($InputPath)) {
    if ($Action -eq "profile") {
        $InputPath = Join-Path $RootDir "templates\task-profiles.json"
    } else {
        $InputPath = Join-Path $RootDir "templates\sample-bloated-mcp-tools.json"
    }
}

switch ($Action) {
    "audit" {
        $pyScript = Join-Path $PSScriptRoot "mcp_token_auditor.py"
        & python $pyScript --input $InputPath
    }
    "minify" {
        $tsScript = Join-Path $PSScriptRoot "schema_minifier.ts"
        & node $tsScript --input $InputPath
    }
    "profile" {
        $jsScript = Join-Path $PSScriptRoot "profile_switcher.js"
        & node $jsScript --input $InputPath --profile $Profile
    }
}
