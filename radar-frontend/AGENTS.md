# AI Coding Agent Guidelines – Radar Frontend

Local guidelines for `radar-frontend/`. This subproject inherits all monorepo-wide rules (engineering principles, Engram, RTK, `context-mode`, dependency approval, interaction tone, and restricted directories) from root `../AGENTS.md`. To understand the package, read `README.md` and `package.json` in this directory.

## 1. Architecture
`radar-frontend/` is an independent Vite + React 19 + TypeScript single-page application managed with `pnpm`.

### Core Setup
- **Build & Dev Pipeline**: Vite 8 (`vite.config.ts`) with `@vitejs/plugin-react` and `@tailwindcss/vite`, `@` mapped to `src/` via `resolve.alias`, and a local dev proxy forwarding `/api` requests to `http://localhost:8000` (`changeOrigin: true`).
- **TypeScript**: Composite project configuration (`tsconfig.json` referencing `tsconfig.app.json` for `src/` browser code, `tsconfig.node.json` for `vite.config.ts`, and `tsconfig.test.json` for `tests/`), with `"@/*": ["./src/*"]` path mapping and `noEmit: true`.
- **Styling & UI Primitives**: Tailwind CSS v4 (`@import "tailwindcss";` plus CSS theme variables in `src/index.css`) and `shadcn/ui` configured with the `base-nova` preset (`@base-ui/react` headless primitives, `lucide-react` icons, and `cn` utility in `src/lib/utils.ts`).
- **Linting**: `oxlint` (`pnpm run lint`).

## 2. Code Style and Conventions
- **Component Ownership**: Add UI components on demand with `pnpm dlx shadcn@latest add <component>`; keep editable primitives under `src/components/ui/` unpruned (Vite tree-shakes unused exports in `dist/`, and pruning breaks future `shadcn` updates) and shared utilities under `src/lib/`.
- **Imports & Pure-Node Modules**: Prefer `@/*` path aliases in `src/components/`, `src/features/`, and `src/hooks/`. Keep `src/lib/` and `src/types/` free of React/JSX and use relative `.ts` imports there so `node --test` executes directly in Node without Vite's bundler.
- **UI & Table Gotchas**: Base UI (`@base-ui/react`) `<SelectValue>` renders the raw `value` string unless given explicit children (`<SelectValue>{label}</SelectValue>`) or `items`; TanStack Table v9 requires `accessorKey` on sortable columns even with `manualSorting: true` (`column_getCanSort` checks `!!column.accessorFn`).
- **API Requests**: Call relative `/api/...` paths so requests work identically through Vite's dev proxy and Caddy in production.
- **Responsive & Theme Discipline**: Build mobile-first layouts and use semantic CSS variables from `src/index.css` so light and dark themes remain consistent.
- **Line Endings**: LF for all source, config, CSS, JSON, and Markdown files; CRLF for Windows `.cmd` and `.ps1` scripts under `auto/`.

## 3. Comments and Documentation
- **Preservation**: Do not delete existing comments unless the associated code is modified or removed; update comments when behavior changes.
- **New Comments**: Write concise, plain English comments explaining *why*, not *what*.
- **Hook Comments**: Add a concise 1–2 line plain-English "why" comment above every React, custom, and third-party hook invocation (`useState`, `useReducer`, `useEffect`, `useRef`, `useMemo`, `useCallback`, `useTable`, etc.) explaining what it manages and why that hook is used.
- **Resulting-State Docs**: Keep `README.md` focused strictly on what currently exists in `radar-frontend/`.

## 4. Subproject Workflows & Constraints
- **Isolated Package Commands**: Run `pnpm` commands scoped to `radar-frontend/` (from this directory or with `pnpm --dir radar-frontend ...`), preserving its independent `package.json` and `pnpm-lock.yaml`.
- **Dependency Approval**: Never run `pnpm add`, `pnpm remove`, `pnpm update`, or `pnpm dlx` without explicit user approval.
- **OpenSpec**: Use centralized `../openspec/` at the monorepo root with the `frontend-*` domain prefix.
- **CI/CD & Ops**: Monorepo CI belongs in root `../.github/workflows/` and deployment/Caddy definitions in `../radar-ops/`.

## 5. Key Locations & Entry Points
- `index.html`, `src/main.tsx`, `src/App.tsx`: SPA entry HTML, React root mount, and root component.
- `src/index.css`: Tailwind CSS v4 entrypoint and light/dark theme variables.
- `src/components/ui/`: Editable `shadcn/ui` (`base-nova` / Base UI) components.
- `src/lib/utils.ts`: Shared `cn` class-name helper.
- `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.test.json`, `components.json`: Vite pipeline, TypeScript project references, and `shadcn/ui` configuration.
- `package.json`, `auto/`: `pnpm` manifest/scripts and Windows helper scripts (`auto/once/create-radar-frontend.cmd`, `auto/once/init-shadcn.cmd`).
