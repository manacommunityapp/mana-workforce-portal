# Mana Workforce Portal

Standalone React + TypeScript portal for Mana Workforce 360: HR operations, payroll & payslips, attendance & duty handovers, leave/expense/timesheet approvals, skill passports, job board, and ecosystem dispatch integrations.

## Local Development

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

## Checks & Build

```sh
pnpm run type-check
pnpm test
pnpm run build
```

## Deployment

Built as a static Vite bundle in `dist/` and served via Nginx using `deploy/Dockerfile` and `deploy/nginx.conf.template`. See [deploy/README.md](deploy/README.md) for container environment variables (`MANA_API_UPSTREAM`).
