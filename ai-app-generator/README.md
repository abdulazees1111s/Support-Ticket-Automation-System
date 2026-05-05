# AI App Generator

A reusable config-driven system that converts JSON app configurations into a working full-stack application:

- Dynamic Next.js UI: forms, tables, dashboards, i18n labels, loading/error states.
- Dynamic Express APIs: CRUD, validation, CSV import, notifications.
- PostgreSQL persistence with Prisma and JSONB dynamic records.
- JWT email/password authentication with user-scoped data access.

## Folder Structure

```text
ai-app-generator/
  backend/                Express + TypeScript API
  frontend/               Next.js + Tailwind dynamic runtime UI
  shared/                 Config parser, schema normalizer, validators
  samples/                Test configurations
  docs/                   Architecture and deployment notes
```

## Implemented Features

1. CSV import system: config-aware CSV parsing and validation.
2. Multi-language i18n: config-driven labels and frontend locale switching.
3. Event-based notifications: created/updated/deleted/imported events produce user notifications.

## Quick Start

```bash
cd ai-app-generator
npm install
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
npm run db:push
npm run dev:backend
npm run dev:frontend
```

Backend runs on `http://localhost:4000`; frontend runs on `http://localhost:3000`.

## Minimal Config

```json
{
  "appName": "Task Manager",
  "fields": [
    { "name": "title", "type": "text", "required": true },
    { "name": "status", "type": "dropdown", "options": ["todo", "done"] }
  ]
}
```

The parser normalizes missing or partial values, ignores unexpected keys, and falls back to safe field renderers for unknown types.

## API Summary

- `POST /auth/register`
- `POST /auth/login`
- `GET /apps`
- `POST /apps`
- `GET /apps/:appId`
- `POST /apps/:appId/import/csv`
- `GET /notifications`
- `PATCH /notifications/:id/read`
- `POST /api/:resource`
- `GET /api/:resource`
- `PUT /api/:resource/:id`
- `DELETE /api/:resource/:id`

Dynamic CRUD resources are derived from normalized config resource slugs.
