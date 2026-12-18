# NeuroScan Frontend Documentation

This directory is organized by purpose. Paths below are relative to the
repository root.

## Start here

- [`ui/ACCESSIBLE_UI_PLAYWRIGHT.md`](ui/ACCESSIBLE_UI_PLAYWRIGHT.md) - mandatory accessible UI, Playwright, i18n, and locale-header requirements.

- [`AGENTS.md`](AGENTS.md) — repository operating rules for coding agents.
- [`development/GETTING_STARTED.md`](development/GETTING_STARTED.md) — local setup, run and verification commands.
- [`blueprint/FRONTEND_BLUEPRINT.md`](blueprint/FRONTEND_BLUEPRINT.md) — the feature architecture reference.

## Documentation areas

| Directory | Purpose |
|---|---|
| `agent-governance/` | Engineering policies, decision register, collaboration rules and reusable agent templates. |
| `auth/` | Authentication and API-contract designs, audits and open questions. |
| `blueprint/` | The synthetic reference feature and its boundaries. |
| `development/` | Setup, workflow and pull-request guidance. |
| `ui/` | Mandatory accessible UI/Playwright requirements, shared UI architecture, CSS rules and backlog. |
| `.agents/skills/` | Project-specific agent skills used during preflight and handoff review. |

Documents marked `TEAM-STATED`, `PROPOSED`, `UNKNOWN` or `REPORTED IMPLEMENTED`
are not interchangeable with source-verified code or an official Backend
contract. Check the current source before implementing against them.
