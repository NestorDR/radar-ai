# Radar AI

Polyglot monorepo for **Radar AI**: quantitative market ratio analysis combined with Context-Augmented Generation (CAG), Retrieval-Augmented Generation (RAG), and agentic risk briefing workflows over a PostgreSQL + `pgvector` data platform.

## About

Evolution of the Radar platform ([`radar-core`](https://github.com/NestorDR/radar-core) and [`radar-infra`](https://github.com/NestorDR/radar-infra)) developed as a final project for the [LIDR AI Engineering program](https://lidr.notion.site/ai-engineering). Each subproject is isolated with its own toolchain, dependencies, and lockfile to avoid cross-stack coupling.

## Planned Architecture

- **`radar-data/`**: Shared Pydantic v2 contracts and consolidated SQL schemas/migrations (`public` and `radar_ai`).
- **`radar-core/`**: Quantitative batch engine (Polars, Numba, TA-Lib) computing daily/weekly market ratios.
- **`radar-backend/`**: FastAPI service for ratios REST API, hybrid RAG search (`pgvector` + FTS/RRF), agents, HITL checkpoints, guardrails, SSE chat, and LLM evaluation.
- **`radar-frontend/`**: Mobile-first web client (Vite, React 19, TypeScript, Tailwind CSS, shadcn/ui, TanStack Table) replacing Metabase.
- **`radar-ops/`**: Docker Compose (`dev`/`prod`), Caddy, systemd timers, Hetzner DNS Terraform, and operational scripts.
- **`knowledge/`** *(planned)*: Curated static RAG corpus for domain indicators, strategies, and ETP risks.

## Project Structure

```text
radar-ai/
├── .agents/                # Shared agent rules (engram, rtk) and skills (ponytail)
├── auto/                   # Local setup and harness helper scripts
├── openspec/               # Spec-Driven Development artifacts (prefixed by domain)
├── radar-backend/          # FastAPI service (ratios REST API, health check, future RAG and agents)
├── radar-core/             # Quantitative batch engine (Polars, Numba, TA-Lib)
├── radar-data/             # Shared Pydantic v2 contracts and consolidated SQL schemas/migrations
├── radar-frontend/         # Web application (Vite, React 19, TypeScript, Tailwind CSS, shadcn/ui)
├── radar-ops/              # Docker Compose (dev/prod), Caddy, systemd timers, Hetzner DNS Terraform, and operational scripts
├── .editorconfig           # Editor formatting defaults across IDEs
├── .gitattributes          # Cross-platform line endings (Windows dev / Linux deploy)
├── .gitignore              # Unified polyglot ignore rules
├── .pre-commit-config.yaml # Root pre-commit hooks and future domain placeholders
├── AGENTS.md               # Root AI coding agent guidelines and domain routing
└── README.md               # Monorepo overview
```

## Requirements

- Git 2.50+
- Python + [`uv`](https://docs.astral.sh/uv/) (for `radar-data/`, `radar-core/`, `radar-backend/`)
- Node.js + [`pnpm`](https://pnpm.io/) (for `radar-frontend/`)
- Docker Desktop / Docker Compose (for local PostgreSQL + `pgvector` and Redis)

## Documentation

Package-level documentation, setup commands, and local `AGENTS.md` guidelines live inside each subproject directory as it is added.

## License

This project is licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See the [LICENSE](LICENSE) file for the full license text.

Under this license, if you modify this software or run it as a network service (SaaS), you must make your modified source code publicly available under the same terms.
