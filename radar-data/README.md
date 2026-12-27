# radar-data

Shared domain models and database contracts for `radar-ai`.

## Domain Models

`radar_data.models` exports the shared Pydantic v2 domain models for the `public` PostgreSQL tables, along with table-name bindings (`__tablename__`) and column-metadata constants derived from `model_fields` (see `src/radar_data/models/__init__.py`).

## Automation Scripts

The `auto/` directory contains Windows `.cmd` convenience helpers (`test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`, `migrate.cmd`) to be run manually from `radar-data/`.

## Database Migrations

Pending `.sql` scripts under `src/radar_data/migrations/` are applied transactionally and tracked in `public.schema_migrations`:

- Windows manual helper (from `radar-data/`):
  ```cmd
  auto\migrate.cmd
  ```

Connection settings are read from PostgreSQL environment variables (see `../radar-ops/envs/.env.dev.template`). Integration tests can pass explicit connection kwargs directly via `apply_migrations(conn_kwargs)`.

## Notes

- `src/radar_data/py.typed`: Empty PEP 561 marker file indicating that `radar_data` ships inline type annotations. Keep it empty so type checkers and tooling used by consumers (`radar-core/`, `radar-backend/`) respect the package types without accidentally triggering the `partial` marker semantics.
