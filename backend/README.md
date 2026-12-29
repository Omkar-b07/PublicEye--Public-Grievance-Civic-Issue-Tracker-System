# PublicEye API

Express serves the REST endpoints and attachments. Mongoose uses the existing users, issues and upvotes collections. Run commands from this directory with Node 22.13+ and MongoDB 8. See the [project setup](../README.md) for environment variables, tests and deployment notes.

## Authentication

| Request | Body or access | Result |
| --- | --- | --- |
| GET /auth/config | Public | Google web client ID or null and a password recovery flag |
| POST /auth/signup | name, email, password, confirmPassword, optional phone | Citizen account and session |
| POST /auth/login | email or username, password | Session for the stored role |
| POST /auth/google | credential from Google Identity Services | Session for an existing Google subject or a new citizen |
| GET /auth/me | Bearer token | Current account |
| PUT /auth/me | Bearer token, name and/or phone | Updated account. An empty phone clears it |
| POST /auth/forgot-password/request | email | Generic acceptance when enabled |
| POST /auth/forgot-password/reset | token, new_password, confirmPassword | Replaces the password and invalidates existing sessions |

A session contains `access_token`, `token_type` and `user`. Send the access token in the `Authorization: Bearer <token>` header. New passwords require at least eight characters after trimming and at most 72 UTF-8 bytes. Login still checks pre-existing bcrypt hashes without applying new password length requirements. Phone numbers accept 7–15 digits and an optional leading plus. Spaces, parentheses and hyphens are stripped.

The API returns a safe `detail` for failures. Duplicate registration or a Google email collision returns 409. Unavailable sign-in providers and disabled recovery return 503. Authentication POSTs and profile updates each have a separate 25-request limit per IP per 15 minutes. Reset requests and submissions each have an additional five-request limit. The in-memory counters are per server process. A multi-instance installation needs a shared store or coordinated gateway limits.

## Report endpoints

- `GET /issues` accepts skip, limit, status, priority, category, search and verified_only. The default page size is 100. Search treats punctuation literally. `GET /issues/map` returns map points. `GET /issues/:id` returns one report.
- `POST /issues` accepts multipart form fields title, description, category, latitude, longitude, optional priority, address and image. Only citizens submit reports. Images support JPEG, PNG, GIF and WebP up to 10 MB.
- `POST /issues/:id/upvote` toggles a vote. `POST /issues/:id/feedback` accepts rating 1–5 and optional text. `POST /issues/:id/flag-false` escalates a disputed resolution. Only the reporter can rate or dispute a resolved issue.
- Administrators use `GET /admin/issues`, `GET /admin/departments`, `GET /admin/issues/:id/duplicates`, and `PUT /admin/issues/:id/{verify,reject,assign,status}`. Assignment takes `assigned_to` and status takes `status`. Admin status and delete routes remain available under both `/issues/:id` and `/admin/issues/:id`, with `/status` appended for PUT.
- Departments use `GET /department/issues` and `PUT /department/issues/:id/{resolve,escalate}`. Their reports must be assigned to their own account.
- Senior authorities use `GET /escalation/issues`, `GET /escalation/overdue`, `PUT /escalation/issues/:id/intervene` and `POST /escalation/auto-escalate`. The action checks high, medium and low priority deadlines at 24, 72 and 120 hours from creation. Administrators retain API access to department and escalation endpoints.

## Data handling

The server verifies JWT signatures and fetches roles from MongoDB on protected requests. Account responses use a field allowlist. Embedded reporter and department details contain only ID, name and role.

Uploads retain their existing `/static/uploads/` paths and are accessible to anyone with a file URL. Avoid sensitive attachments. Keep the upload directory on persistent storage and back it up with the database. Report deletion clears votes but leaves attachment files untouched.

Run `npm test` for integration tests against short-lived, separate MongoDB processes. The test fixture does not use the application's database URI or send real email.
