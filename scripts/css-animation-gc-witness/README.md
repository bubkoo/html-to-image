This is a failure-observation workflow, not a GC repair or a standard CI result.

The three `firefox-gc-reference-*` files are byte-identical copies from
`docs/evidence/document-property-lifetime/dom-access-raw.tar.gz`:

- installer: `e624edfdd10bb3447e823447460cd9ed5676d867f625187cfc2b689bca9775d6`
- content method: `349b6d83cb332e7f4551b84f0a1ef43792355e19ba0aeeaf5e0d15bfa8d9e230`
- parent method: `09822e64784966122833a63037986f9470222643d8b1f19bd67cdfcbf07c4677`

Installation requires Linux, exact original `omni.ja` SHA256
`f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3`,
and all three original Juggler source hashes. A matching Playwright version or
Firefox revision alone is insufficient. The workflow uses its own engine cache,
the original `ubuntu-latest` runner label, and Node 24.22.3; actual runner image,
OS, merge parents, source-tree identity, and source bytes are recorded.

`pnpm test` runs exactly once per fixed case. The single job uses one runner
image for unpatched/hook0, patched/hook0, unpatched/hook1, patched/hook1,
in that order. All earlier results remain historical observations; runner
image differences and the remaining time/order effects preclude a unique
causal conclusion from this sequence. Existing expectations, three primary GC calls,
skips and test deadlines are unchanged. With the workflow flag enabled, both
Firefox test cases record their cached primary verdict. Only a false verdict
registers existing WeakRef wrappers and requests heap inspection. No source
target is marked, dereferenced again or deliberately held by this observer.

The observer is installed before testing (including Juggler changes/startup
logging), so it may prevent a failure from reproducing. Only heap inspection
is deferred until the cached failure.

The 2s browser budget includes transport; the Node command uses its remaining
deadline, reserving time for an incomplete receipt. A timeout is not native
cancellation. The original privileged method can continue its snapshot or
10s GC/CC-log request after the caller stops waiting. Late remote handles are
disposed on settlement; the browser helper deletes its registry in `finally`
and attempts to report its deletion result with `console.warn`. Vitest may
omit that detail from the captured log. Without an actual retained log or
receipt, deletion status is unknown; source-level `finally` and offline
controls are not a runtime acknowledgement. Native
DevTools prior boolean state restoration is reported only from returned
open/close receipts; this is not proof about native registration counts.
Pending operations, missing raw files, or a snapshot with no unique target
remain **no witness**; process termination is an additional final boundary,
not proof that an in-flight operation was cancelled. Synchronous native work
and JSON serialization cannot be preempted by JavaScript timers.

Snapshots, Debugger wrappers/DevTools registration and subsequent diagnostic
GC/CC can alter the graph. Paths may contain inspector roots. A later missing
target or changed reachability cannot overturn the cached primary failure.
Raw snapshots/logs are copied only when acknowledged within the budget.

The workflow restores the exact original archive in an `always()` step and
uploads the restoration receipt alongside the original test exit code/log.
If a worker is forcibly lost, neither that step nor an in-process `finally`
can promise completion; this is why the cache is job-owned. Standard `ci.yml`
and all production sources are unchanged.
