# radar-data

Shared domain models and database contracts for `radar-ai`.

## Automation Scripts

The `auto/` directory contains Windows `.cmd` convenience helpers (`test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`) to be run manually from `radar-data/`.

## Notes

- `src/radar_data/py.typed`: Empty PEP 561 marker file indicating that `radar_data` ships inline type annotations. Keep it empty so type checkers and tooling used by consumers (`radar-core/`, `radar-backend/`) respect the package types without accidentally triggering the `partial` marker semantics.
