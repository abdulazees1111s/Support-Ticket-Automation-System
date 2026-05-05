# API

All routes except `/auth/*` require:

```text
Authorization: Bearer <jwt>
```

## Auth

```http
POST /auth/register
POST /auth/login
```

Body:

```json
{ "email": "user@example.com", "password": "password123" }
```

## Apps

```http
GET /apps
POST /apps
GET /apps/:appId
POST /apps/:appId/import/csv
```

`POST /apps` accepts the raw JSON app config. The server stores the normalized config and returns warnings for partial or inconsistent configs.

CSV import body:

```json
{ "csv": "title,status\nShip MVP,todo" }
```

## Dynamic CRUD

```http
POST /api/:resource
GET /api/:resource
PUT /api/:resource/:id
DELETE /api/:resource/:id
```

Example:

```http
POST /api/tasks
```

```json
{ "title": "Ship MVP", "status": "todo" }
```

## Notifications

```http
GET /notifications
PATCH /notifications/:id/read
```
