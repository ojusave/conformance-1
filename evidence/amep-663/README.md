# AMEP reference client run against MCP conformance #663

The Call Statements 0.6 reference gateway passed all five checks on both MCP 2025-11-25 and 2026-07-28. Each tool dispatched exactly once per protocol version. The gateway read the recovery URI for each original invocation.

| Tool | Recovery result | Gateway.call() | Gateway.outcome() | Dispatches per version |
| --- | --- | --- | --- | --- |
| issue_ticket | Signed statement returned | TypeError: fetch failed | established: true, disposition: completed, effectCount: 1 | 1 |
| issue_pass | -32002 Statement not found | TypeError: fetch failed | established: false, reason: statement not recoverable: read failed or not found | 1 |
| issue_permit | -32603 Statement unavailable | TypeError: fetch failed | established: false, reason: statement not recoverable: read failed or not found | 1 |

A caller that only catches the exception sees the same error in all three cases. The outcome API preserves the distinction between confirmed completion and an unestablished outcome.

- [2025-11-25 caller output](2025-11-25/caller.jsonl) and [fixture checks](2025-11-25/checks.json)
- [2026-07-28 caller output](2026-07-28/caller.jsonl) and [fixture checks](2026-07-28/checks.json)

## Reproduce

Run from the conformance checkout using Node 24.24.0. The tested conformance commit was `7b6b55e8f75d562bddc2765cde43d7f4484655bd`. Check out AMEP commit `79488e6acafc4d51dacbadbd7b89f3c215df098a` in a sibling directory named `amep`.

```sh
cp evidence/amep-663/run-663.mjs ../amep/packages/mcp-evidence/
(cd ../amep/packages/mcp-evidence && npm install @modelcontextprotocol/client@2.6.0 @modelcontextprotocol/server@2.6.0)
npm ci
npm run build
for version in 2025-11-25 2026-07-28; do
  node dist/index.js client \
    --command "node ../amep/packages/mcp-evidence/run-663.mjs" \
    --scenario sep-9997-client-call-statement-recovery \
    --spec-version "$version" --force -o "results/$version"
done
```

The launcher loads observer keys from the same loopback HTTP fixture, with redirects disabled, and passes those keys to the gateway. The AMEP library and the conformance scenario were unchanged. This run uses the proposal author's reference implementation.
