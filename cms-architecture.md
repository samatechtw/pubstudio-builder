# Custom data access

The site owner and admins manage tables and rows. Treat every value in published JavaScript,
including table names and behavior arguments, as public. A visitor can call the API directly.

## Table policy

Store a public policy in each site's SQLite `custom_data_info`. Only the owner and admins
can set it through `CreateTable` or replace it through `UpdateTable`. Omission on update
preserves the policy. An empty object revokes access. Existing tables start private.

Keep the current custom data endpoint. Each enabled operation has a fixed contract.

- `AddRow` accepts only the listed input fields. Built-in forms opt in their form fields.
  Additional columns, such as internal notes, stay private.
- `GetRow` requires equality on one configured field and returns only listed fields.
  Assume visitors can enumerate the lookup values and publish only non-sensitive data.
- `UpdateRow` requires a private, random UUIDv4 in a designated row column. The owner
  generates a different code for each recipient and shares it privately. Match the code
  on the write itself, allow only listed fields, and return no row data. Rotate or clear
  the code to revoke access. Never include it in the page, a public lookup or event email.

For example, an owner can publish article titles and bodies by slug, accept messages in a
separate inbox, and distribute invitation codes to edit attendance in a guest list. Keep
editable tables separate from anonymous inserts so visitors cannot provision credentials.
A code grants its holder the specified edit, without proving their identity.

Use the same validation and event paths as owner writes. Reject unconfigured operations,
extra fields and unrestricted filters. Keep schema changes from reviving stale permissions.
Listing, deletion, schema changes and event configuration always require management access.

## Configuration

Set `data.public_access` in a table request. Each example below is a complete policy for
a different table.

```json
{ "add": ["email", "message"] }
```

```json
{ "get": { "by": "slug", "fields": ["title", "body"] } }
```

```json
{ "update": { "code_column": "invite_code", "fields": ["attending"] } }
```

Use `helpers.updateRow("guests", rowId, { attending: "yes" }, editCode)` to send the
recipient's code as `data.edit_code`. Use a dedicated column without a default value.
Removing or renaming a field used by the policy clears public access to the table.

## Abuse and deployment

Allow ten attempts per site and TCP peer for 60 seconds from the first request. All
`AddRow` calls and public `UpdateRow` calls share that limit. Further attempts receive
HTTP 429 before writes or email. Each process has its own in-memory counters and restarts
clear them. The current HTTPS proxy loses the visitor IP and forwards untrusted headers.
Visitors share a budget behind ingress. To separate visitors, preserve the source through
the proxy chain, restrict ingress access and verify header replacement before trusting it.

Review existing form fields before rollout and enable only the intended submissions.
Sites store copies of form behaviors. Refresh those copies to enable the pending guard.
Replace unrestricted lookups and distribute individual codes for private edits.

## Later extensions

- Add a visual policy editor and private code issuance for site owners.
- For member accounts, bind actions to verified identities and server-side row ownership.
- For more than one view per table, name the operations and keep the same field contracts.
- Add shared rate limits and email quotas if the Site API scales to multiple replicas.
