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
- `POST /issues` accepts multipart form fields title, description, category, latitude, longitude, optional priority, address and image. Only citizens submit reports. See the image limits below.
- `POST /issues/:id/upvote` toggles a vote. `POST /issues/:id/feedback` accepts rating 1–5 and optional text. `POST /issues/:id/flag-false` escalates a disputed resolution. Only the reporter can rate or dispute a resolved issue.
- Administrators use `GET /admin/issues`, `GET /admin/departments`, `GET /admin/issues/:id/duplicates`, and `PUT /admin/issues/:id/{verify,reject,assign,status}`. Assignment takes `assigned_to` and status takes `status`. Admin status and delete routes remain available under both `/issues/:id` and `/admin/issues/:id`, with `/status` appended for PUT.
- A dispute accepts an optional `reason` (up to 1,500 characters). Once a rating or dispute is recorded, the other action is blocked for that resolution.

### Department and oversight routes

Department users can act only on their own assignments. Senior authorities have access to the escalation routes. Administrators can use both sets of routes. All requests require a bearer token.

| Method and path | Behaviour |
| --- | --- |
| `GET /department/issues` | List assigned complaints with deadlines, including closed and disputed work. |
| `PUT /department/issues/:id/start` | Record the first work start on an active assignment. |
| `PUT /department/issues/:id/resolve` | Close work after it has started. Send optional `remarks` (up to 2,000 characters) and optional `image` as multipart form data. |
| `PUT /department/issues/:id/escalate` | Send an active assignment for review once. The department retains the assignment. |
| `GET /department/issues/:id/photo` | Retrieve the repair image for an accessible assignment. |
| `GET /escalation/overview` | Return the reporting fields for all complaints and the department directory. Apply filters in the client. |
| `GET /escalation/issues` | List escalated complaints still open or disputed. |
| `GET /escalation/overdue` | List overdue assignments. Deadlines are measured from submission. |
| `GET /escalation/issues/:id/photo` | Retrieve a repair image for review. |
| `POST /escalation/auto-escalate` | Escalate eligible overdue work. Supply `ids` with 1–200 IDs to limit the action. Omitting `ids` targets all eligible complaints. |
| `PUT /escalation/issues/:id/intervene` | Resolve an eligible overdue, escalated or disputed complaint. Decision `remarks` are optional. |
| `PUT /escalation/issues/:id/reopen` | Return an assigned disputed resolution to the department. Include required `remarks` of up to 2,000 characters. The original deadline stays in effect. |

See [reporting and deadline definitions](../docs/operations.md#senior-authority-reporting) for how these events affect the dashboard.

## Data handling

The server verifies JWT signatures and fetches roles from MongoDB on protected requests. Account responses use a field allowlist. Embedded reporter and department details contain only ID, name and role.

New originals and repairs are stored in the issue document as WebP. Upload a still JPEG, PNG, GIF or WebP up to 10 MiB and 40 megapixels. The API strips metadata, fits images within 1600 × 1600 and caps each stored photo at 3 MiB. Monitor Atlas capacity and include photos in database backups.

Use GET /issues/:id/photo with a Bearer session for new originals. Original images follow report visibility. Repair access stays restricted to the existing department and authority routes. Neither binary field appears in list or detail JSON. Deleting a report also removes its embedded photos.

Existing /static/uploads/ references require an authenticated viewer with access to a matching report and the original file in UPLOAD_DIR. Old files are neither copied into Docker nor migrated on startup. Preserve them separately if needed. External image references remain external and receive no PublicEye authorization header.

## Render deployment checks

Use the backend directory as Docker context with ./Dockerfile. The service listens on PORT, with 8000 as the local default. Use /health/ready for readiness (database ping) and /health/live for process liveness. Auto-deploy is disabled in render.yaml. Check the actual dashboard separately before pushing.

Set NODE_ENV=production, an independent random JWT_SECRET of at least 32 characters, CLIENT_ORIGINS with explicit HTTPS origins, and MONGODB_URI with the Atlas database name. Use an Atlas database user scoped to the application database with index creation privileges. Allow the Render service's outbound addresses in Atlas. Verify the trusted proxy count before using TRUST_PROXY_HOPS=1. Preserve existing Google and recovery settings independently in the host environment. Never put secrets into the Docker build context.

Run `npm test` for integration tests against short-lived, separate MongoDB processes. The test fixture does not use the application's database URI or send real email.

## Email delivery

Choose exactly one backend transport. Restart the API after changing its environment. Never put email credentials in frontend variables, Git, the Dockerfile or a build argument.

For Render Free, configure these values in the service environment alongside the existing authentication and database settings.

```dotenv
EMAIL_PROVIDER=brevo
BREVO_API_KEY=<Brevo API key>
MAIL_FROM=PublicEye <verified-sender@example.org>
FRONTEND_URL=https://your-frontend.example.org
```

Use a verified Brevo sender (a bare email address is also accepted) and a transactional API key from Brevo's SMTP & API settings. The SMTP key is a separate credential. Use the actual deployed HTTPS frontend origin with no path. Include it in CLIENT_ORIGINS. The frontend serves the same PublicEye logo at /publiceye-email.png. Verify that this file is publicly readable after frontend deployment. Disable link tracking for password reset mail and verify that the link fragment survives any provider rewriting before enabling live recovery.

The [Brevo transactional API](https://developers.brevo.com/reference/send-transac-email) receives HTML and plain text over HTTPS. Each event has a stable idempotency key and a ten-second request deadline. There are no automatic retries or cross-provider failovers. Invalid credentials, rate limits, timeouts and unconfirmed delivery invalidate the pending reset. An email arriving after a timeout can contain an unusable link. Request another reset if needed. Confirmation failures never reverse a completed password change.

For local testing, omit EMAIL_PROVIDER or set it to smtp. Keep the existing SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASS, MAIL_FROM and FRONTEND_URL. SMTP retains the embedded CID logo. Both providers use the same 15-minute single-use reset links. GET /auth/config reports configuration availability only. It does not validate live delivery. Automated tests use simulated mail transports and disposable databases.
