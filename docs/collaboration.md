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
Changes to version, context, defaults, pages or page order require a revision.
Name and metadata updates can omit it.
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

Hosted sites use one Site API instance per SQLite database. Platform API replicas use
PostgreSQL LISTEN/NOTIFY to signal a new revision and read changes from the durable log.
Heartbeats reconcile missed notifications every 25 seconds. Each site version retains
up to 1,000 revisions. Older clients reload a snapshot and expired retries return 409.

Set `VITE_SNAPSHOT_SITE_IDS` to a comma-separated list of site UUIDs at web build time
to use revision-checked PATCH saves and skip live subscriptions for those sites.
Batch logs include command count, elapsed milliseconds and conflicts. Debug logs identify
socket reconnects. After authentication fails, the editor waits for a new token before
retrying. The canvas defers refresh during rich-text editing.

Shared integration contract and socket test helpers are in `libs/shared/util-test-collaboration`.
The hosted and platform test entry points supply only URLs, authentication, and reset
configuration. Run sequentially: the platform reset helper also resets the hosted Site APIs.

From the builder repository:

```sh
pnpm test libs/frontend/feature-site-store-init
(cd apps/api-site-test && ../../node_modules/.bin/vitest run test/integration/collaboration.spec.ts)
cd backend
cargo test -p lib-shared-site-api collaboration
```

Alternatively, run `vitest run test/integration/collaboration.spec.ts` from
`apps/api-site-test`. In the platform repository, run
`vitest run test/integration/local-site/collaboration.spec.ts` from
`apps/api-platform-test`.
