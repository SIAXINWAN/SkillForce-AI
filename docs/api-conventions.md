# API Conventions

## Basic Rules

- All API endpoints use the `/api` prefix.
- Request header: `Accept: application/json`
- After login, include `Authorization: Bearer <token>` in every request.
- Use lowercase plural nouns for URLs: `/api/jobs`, `/api/applications`.
- Methods: GET to retrieve, POST to create, PUT to update, DELETE to delete.

## Successful Response

```json
{
  "success": true,
  "message": "OK",
  "data": { ... }
}
```

## Failed Response

```json
{
  "success": false,
  "message": "Error description",
  "errors": null
}
```

## Status Codes

200 Success | 201 Created successfully | 401 Unauthenticated | 403 Forbidden | 404 Not found | 422 Validation failed

## Exceptions

Laravel's default 401 (unauthenticated) and 422 (validation failed) response formats are:

```json
{
  "message": "...",
  "errors": {
    "field": ["Description"]
  }
}
```

The frontend should consistently read `message` and `errors`.

## Role-Based Route Groups (To Be Created Later)

- `/api/admin/...` — superadmin
- `/api/company/...` — company
- `/api/student/...` — student
