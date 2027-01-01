# Radar Frontend — Web Application

Vite + React 19 + TypeScript single-page application for `radar-ai`, managed as an independent `pnpm` subproject.

## Current UI Scope

- **Global Header (`AppHeader`):** Branded `Radar AI` logo, horizontal navigation (`Ratios`, `GitHub`), and slate-blue dark (default) / light theme toggle.
- **Ratios Dashboard (`RatiosView`):** Mobile-first ratios dashboard supporting all four views (`Best by Date`, `Best Entries`, `Best Exits`, `All Ratios`) via a toolbar view selector and `?view=` URL parameter. Consumes `GET /api/v1/ratios/{best-by-date,best-entries,best-exits,all}` and `GET /api/v1/ratios/filter-options` with URL-synchronized filter pills (`Security`, `Time Frame`, `Eval`, `Gain Prob`, `Input Date`/`Exit Date`, `More filters`), desktop table (`@tanstack/react-table` v9) with sticky `Security` column and column selector, mobile expandable cards (with `Output Date` sorting), and server-side pagination (`First`/`Previous`/`Next`/`Last`).

## Prerequisites

- Node.js 24+ and [pnpm](https://pnpm.io/)

## Installation

Run from `radar-frontend/`:

```powershell
pnpm install
```

## Quick Start

Run from `radar-frontend/`:

- Start dev server: `auto\dev.cmd` (or `pnpm dev`)
- Lint and type-check: `auto\lint.cmd` (or `pnpm lint` and `pnpm typecheck`)
- Run pure-logic unit tests: `pnpm test`
- Build production bundle (`dist/`): `auto\build.cmd` (or `pnpm build`)
- Preview production build: `pnpm preview`

## Configuration

Copy [.env.template](.env.template) to `.env.dev` (local IDE development) or `.env.prod` (production build), both gitignored, and see `.env.template` for all supported environment variables and defaults.

## Automation Scripts

Windows helpers in `auto/` (run from `radar-frontend/`): `dev.cmd`, `lint.cmd`, `build.cmd`, `update.cmd`, `cleanup.cmd`, plus one-time setup helpers in `auto/once/`.
