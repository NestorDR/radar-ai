# Radar Frontend — Web Application

Vite + React + TypeScript single-page application for `radar-ai`, managed as an independent `pnpm` subproject.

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
- Lint and type-check: `auto\lint.cmd`
- Build production bundle (`dist/`): `auto\build.cmd`
- Preview production build: `pnpm run preview`

## Configuration

Copy [.env.template](.env.template) to `.env.dev` (local IDE development) or `.env.prod` (production build), both gitignored, and see `.env.template` for all supported environment variables and defaults.

## Automation Scripts

Windows helpers in `auto/` (run from `radar-frontend/`): `dev.cmd`, `lint.cmd`, `build.cmd`, `update.cmd`, `cleanup.cmd`, plus one-time setup helpers in `auto/once/`.
