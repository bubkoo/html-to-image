# Historical GC observer controls

Run the `GC observer lifetime controls (diagnostic)` workflow manually on this branch. It uses a private Playwright browser directory and a byte-pinned, reversible Firefox probe. Standard CI keeps its ordinary test command and unmodified browser installation.

`GC_OBSERVER_DIAGNOSTICS=1` compiles the optional post-primary observer lane into the tests. Without it, no paired observer scenarios, additional observer collections or reference-only heap request are executed, including after a failed primary. Primary booleans are cached before inspection and the original release assertions still determine the test verdict. A diagnostic workflow can therefore fail; it is not a required production regression job.

The native strong-held and historical before controls are diagnostic measurements, not new default tests that must release their deliberately retained objects. Existing evidence describes older source/probe identities; merging newer production sources does not turn those old measurements into fresh acceptance. The production implementation follows the document-property-lifetime base, including its native DOM descriptors.

The old `gc-diagnostic-cache.mjs` remains available to reproduce documented historical sorting controls. The new manual workflow runs the full original test sequence once and does not automatically repeat a failed source suite.
