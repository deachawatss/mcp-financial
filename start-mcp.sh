#!/bin/bash
# Financial MCP Server — stdio transport for Claude Code (all Oracles)
export PATH="/home/deachawat/.bun/bin:$PATH"

cd "$(dirname "$0")"
exec bun src/index.ts "$@"
