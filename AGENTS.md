# Working on this app

A Protobase app: each resource's data config in `config/<name>/data.ts` and its screens in `config/<name>/ui.ts`, all
exported from `config/index.ts`, over a Postgres database. Reference: https://docs.protobase.net.

## Database changes

- Every change to the app's own schema is a new migration file in `db/migrations/`, numbered after the last one (`023_returns.sql`).
  Never edit or remove a migration that exists: it has already run on the live database.
- Expand only, where possible: add tables, columns and indexes, and keep what the running app still reads. Rename or
  drop only when asked to, once nothing uses it.
- New steps of Protobase's own schemas, the `auth` schema's included, are not written into `db/migrations/`:
  `protobase migration` records them in `protobase.snapshot.json`, which is committed as written, and `db:migrate`
  applies them. Protobase owns those objects and orders their changes.
- A new table gets `organization_id integer not null references core.organizations (id)` and `.tenant(...)`, like the
  others: people work in one organization at a time, and see only its rows (`auth.organizations` in `protobase.config.ts`).

## Never touch

- `auth/` and the `auth` schema, by hand: sign-in and accounts. Only the steps Protobase records change the `auth`
  schema.
- `.github/workflows/`, unless the task asks for a CI change; that pull request then changes only CI.

## Scripts

The platform runs `db:migrate` (Protobase's own schema steps included), `typecheck`, `test` and `protobase doctor`, with
their settings in the environment: keep them working. Run `typecheck` and `test` before you finish, and after a
migration `db:migrate` and `db:doctor`, which fails on a list, filter or sort that no index serves. `db:seed:base` loads the reference data and organization 1 (in the auth schema too),
and `db:seed` the sample data, replacing everything in the app's tables but the sign-in accounts' users.
