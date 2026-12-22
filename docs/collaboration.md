# Collaboration

## Model

Edits are sent as command batches. The server replays each batch against the latest site
and commits the new snapshot, a revision bump, and the operation log. Non-overlapping
edits from different sources merge on their own. A command whose precondition fails
(expected prior value, parent exists, id absent) rejects the whole batch with a 409,
and the client keeps the rejected work for recovery. Undo history is per tab, undo
submits the inverse as a new command. Loading the accepted version after a conflict
restores the tab's history from its last clean state, so rejected edits cannot be undone
over the other writer's values. Presence, cursors and character-level text merging
are not handled.

Imports, templates and resets replace the document with a PATCH. Both APIs check
`base_revision` in the update query and return `409 UpdateStale` on a mismatch.
**Overwrite Data** fetches the latest revision before trying again. A successful
replacement sends `snapshot_reset` to other tabs. Pending edits survive a reload
in session storage and replay only on the latest version.

## Transport

The builder submits idempotent command batches over HTTP and receives committed
operations over an authenticated WebSocket. HTTP operation reads are retained for
visibility checks, write reconciliation, and recovery from revision gaps.

`backend/lib-shared-site-api/src/collaboration` controls sockets, room subscriptions, catch-up
validation, and HTTP replay errors. Each API supplies its own authorization and database queries.
The replay crate contains wire types and deterministic command replay (no Tokio dependency).

The client sends its token in the first socket message. The server subscribes before reading
the durable log and deduplicates queued events by revision. Catch-up reads use a consistent
database transaction. Missing, compacted, or truncated operation ranges trigger a snapshot
reset before partial operations are sent. Socket writes time out after ten seconds.

Fan-out is process-local. A hosted site's SQLite database pins it to one Site API
instance. Heartbeats reconcile the durable log every 25 seconds so a missed
notification does not leave a client permanently stale. Immediate fan-out across
multiple Platform API replicas would require a shared event broker.

Shared integration contract and socket test helpers are in `libs/shared/util-test-collaboration`.
The hosted and platform test entry points supply only URLs, authentication, and reset
configuration. Run sequentially: the platform reset helper also resets the hosted Site APIs.

From the builder repository:

```sh
pnpm exec nx test frontend-feature-site-store-init
(cd apps/api-site-test && ../../node_modules/.bin/vitest run test/integration/collaboration.spec.ts)
cd backend
cargo test -p lib-shared-site-api collaboration
```

Alternatively, run `vitest run test/integration/collaboration.spec.ts` from
`apps/api-site-test`. In the platform repository, run
`vitest run test/integration/local-site/collaboration.spec.ts` from
`apps/api-platform-test`.
