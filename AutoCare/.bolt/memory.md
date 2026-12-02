# Project memory

## Product intent & audience

- Full-stack web app for tracking vehicle maintenance, service history, reminders, and expense reports.
- Likely audience: individual vehicle owners or small fleet managers wanting centralized maintenance records.

## Brand personality & voice

- Utility-focused; professional, clear, and dependable.
- Design ethos from user: beautiful, non-cookie-cutter, production-grade quality.

## Visual design & UX direction

- Frontend: React + TypeScript + Vite + Tailwind CSS + Lucide React icons.
- Use `@/` path alias for all project module imports (maps to `src/`).
- Avoid extra UI theme/icon packages unless explicitly requested.
- Expect polished, modern UI suitable for production deployment.

## Decisions, constraints & rationale

- Stack split: React/TS frontend served by Vite; Python Flask backend; PostgreSQL database.
- Lucide React is the icon library of choice.
- Tailwind CSS is the styling approach; no alternate theme systems.
- Path aliasing enforced via `@/` to keep imports clean and maintainable.

## Open questions & assumptions

- Backend and frontend may live in the same project or separate repos — not yet confirmed.
- Database schema, API design, and authentication strategy are not yet defined.
- Reminder/notification mechanism (cron, background jobs, in-app only) is unspecified.
- Deployment target and environment configuration not yet discussed.
- Whether the app is single-user or multi-user is unknown.