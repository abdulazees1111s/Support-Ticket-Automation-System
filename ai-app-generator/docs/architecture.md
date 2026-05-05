# Architecture

## Runtime Model

The platform stores app definitions, not generated one-off source files. A user submits JSON, the shared parser normalizes it, and both backend and frontend consume the same normalized shape.

```mermaid
flowchart LR
  A["JSON config"] --> B["shared parser"]
  B --> C["Normalized app config + warnings"]
  C --> D["Next.js dynamic renderer"]
  C --> E["Express dynamic routes"]
  E --> F["PostgreSQL JSONB records"]
  E --> G["Notifications"]
```

## Config Parser Engine

Location: `shared/src/parser.ts`

Responsibilities:

- Ensure config root is an object.
- Default `appName` to `Untitled App`.
- Derive `resource` from app name when absent.
- Convert missing field names to `field_1`, `field_2`, etc.
- Convert unknown field types to `unknown`, preserving `originalType`.
- Normalize dropdown and multiselect options.
- Normalize feature flags for CSV import, i18n, and notifications.
- Return warnings instead of throwing for recoverable config issues.

## Backend

Location: `backend/src`

Express is intentionally thin. The dynamic behavior lives in services:

- `appService`: create/list/load app configs.
- `recordService`: CRUD against dynamic JSONB records.
- `csvService`: parse CSV, validate rows, bulk insert accepted rows.
- `notificationService`: event-based user notifications.
- `authService`: email/password auth with JWT issuance.

Dynamic CRUD routes:

- `POST /api/:resource`
- `GET /api/:resource`
- `PUT /api/:resource/:id`
- `DELETE /api/:resource/:id`

The resource name is looked up per authenticated user, so two users can own apps with the same resource slug without data leakage.

## Database Strategy

The implementation uses PostgreSQL JSONB through Prisma:

- `App.config`: normalized app config.
- `DynamicRecord.data`: user-created records matching that app's fields.
- `App.ownerId + App.resource`: unique dynamic resource namespace per user.

This avoids runtime DDL and survives config changes. When fields are added, existing records simply omit those keys until edited. When fields are removed, old keys remain stored but stop rendering because the table only displays fields from the current config.

## Frontend

Location: `frontend`

The runtime UI uses:

- `DynamicForm`: renders fields from config.
- `FieldRenderer`: field-type registry and fallback renderer.
- `DynamicTable`: renders only configured fields.
- `LocaleProvider`: config-driven label translation.
- `NotificationsBell`: reads event notifications.

Unknown field types render as safe text controls with a warning. Missing fields are patched by the parser before the UI sees them.

## Extensibility

To add a field type:

1. Add it to `shared/src/types.ts`.
2. Add it to `SUPPORTED_FIELD_TYPES` in `shared/src/fieldRegistry.ts`.
3. Add backend validation in `shared/src/validation.ts` if needed.
4. Add frontend rendering in `frontend/components/FieldRenderer.tsx`.

No CRUD route or database migration is required for new field types unless the feature needs new platform-level data.

## Error Handling

Recoverable config problems become warnings. Request and runtime errors return structured JSON:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Record validation failed.",
    "details": []
  }
}
```

The Express error middleware catches unknown exceptions and returns `INTERNAL_ERROR` without crashing the process.
