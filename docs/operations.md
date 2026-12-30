# PublicEye operations and reporting

[Project overview](../README.md) · [API guide](../backend/README.md) · [Browser demo](../frontend/src/demo/README.md)

## Optional sign-in and email settings

### Google

Create a Web application client in [Google Cloud](https://console.cloud.google.com/auth/clients). Add the exact browser origins you use, such as `http://localhost:5173`, under authorised JavaScript origins. Put the public client ID in `GOOGLE_CLIENT_ID` in `backend/.env`, restart the API and reload the page. No Google client secret is needed. The API supplies this ID to both forms through `GET /auth/config`. Leaving it empty hides Google sign-in and disables `POST /auth/google`.

The server uses [Google's ID-token verification flow](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) and requires a verified email. A new subject gets a passwordless citizen account only when the email is unused. If a different account already owns the email, use its original sign-in method.

### Password recovery

Set `FRONTEND_URL` to the trusted frontend origin and `MAIL_FROM` to a verified sender. Use `EMAIL_PROVIDER=brevo` with a backend-only `BREVO_API_KEY` on Render Free. For local SMTP, leave `EMAIL_PROVIDER` unset or choose `smtp` and configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS`. Port 465 uses implicit TLS. Other SMTP ports require STARTTLS. Missing settings disable recovery. Google-only users sign in through Google. See [email delivery configuration](../backend/README.md#email-delivery).

Following the [OWASP password recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), requests receive the same response for known and unknown addresses. The email contains a random link valid for 15 minutes. The token travels in the URL fragment. Only its digest and expiry are stored in MongoDB. A successful reset consumes the token in one database update, invalidates earlier JWTs and requires a fresh login.

## Upgrading an existing installation

- Keep the existing MongoDB database and uploads directory. Back them up before rollout. This version retains string IDs, roles, bcrypt hashes, issue references and upvote indexes. Mongoose 9 adds a unique sparse `google_sub` index. Existing accounts can omit the new fields. No data migration, collection drop, default account insertion or backfill runs at startup.
- Run against a staging copy before rollout, especially if upgrading from an older MongoDB server. The dependency update uses Mongoose 9 and MongoDB Node driver 7. Test coverage uses MongoDB 8. Keep the database user's index creation permissions in mind on first startup.
- Review any demo accounts created by earlier versions and rotate historical credentials that may have been exposed. Existing accounts are never deleted automatically. An unexpired V1 token can still work if the signing key is unchanged. Rotating the key requires everyone to sign in again.
- Use `NODE_ENV=production`, an explicit `MONGODB_URI`, and a random `JWT_SECRET` of at least 32 characters. `ACCESS_TOKEN_EXPIRE_MINUTES` defaults to 10080. Supply exact comma-separated frontend origins in `CLIENT_ORIGINS`. Production startup requires a nonempty list of exact HTTPS origins, without paths or trailing slashes. Only set `TRUST_PROXY_HOPS` if the trusted reverse proxy chain has a known fixed length.
- Set the public `VITE_API_URL` before building the frontend. Keep secrets out of Vite settings. The existing Vercel and nginx rules route deep links to the SPA. Configure the API environment separately on the backend host. New uploads persist in MongoDB. Back up any pre-existing files in `UPLOAD_DIR` separately. Local attachment URLs now require authenticated requests.
- For the existing local Docker Compose stack, supply `JWT_SECRET` through the shell or the ignored root `.env`. Compose serves the UI at `http://localhost:3000`. It uses a named MongoDB volume and a separate uploads volume. The local Compose configuration does not pass optional Google or mail settings by default.

## Senior authority reporting

The senior authority and admin roles can access the reporting API. The dashboard filters the complete reporting response before pagination, charting or export. Dates include both selected submission days in UTC. A department filter uses the current assignment. Monthly points count submissions in each recorded UTC month. Months without recorded submissions have no plotted point.

- Total counts all matching complaints, including rejections. Active (pending work) excludes rejections and undisputed resolutions. A dispute remains active until decided. The status donut separates disputes from resolved complaints.
- Assigned counts reports currently linked to the department, including closed cases. Resolution percentage is 100 × undisputed resolved / assigned. Overall, the denominator is total complaints.
- Overdue counts unresolved in-progress reports past the original submission deadline. High, medium and low priorities allow 24, 72 and 120 hours respectively. Escalated counts active reports with an escalation timestamp, including escalated disputes. These queues overlap.
- Average resolution hours use the arithmetic mean of final resolution time minus submission time for undisputed resolutions with valid, ordered timestamps. SLA compliance is 100 × on-time resolutions / measured resolutions. Only resolutions with valid times and a known deadline qualify. Meeting the deadline exactly counts as on time. Open cases are excluded.
- Satisfaction is the mean of recorded whole-number ratings from 1 through 5. Missing observations and zero denominators display as a dash and export as empty cells. Counts can legitimately be zero.
- Reopening requires a disputed resolution, an assigned department and a decision note. The original SLA remains in force. Reopening clears the current escalation, start and resolution timestamps and preserves recorded history. Historical disputes may have no reason. The API accepts an optional reason on the existing citizen dispute request.
- CSV downloads contain aggregate results only. The analytics summary uses hours, percentages and ratings out of five. The department export uses the table columns. Formula-like cells are prefixed with an apostrophe and fields are quoted.

## Local database demo

This optional, database-backed environment is separate from the 18-report browser demo. Install both projects' dependencies and Google Chrome. Start a standalone local MongoDB process bound only to 127.0.0.1 on port 27019 with a dedicated local data directory. In a development shell without database or hosting variables, run

```sh
cd backend
npm run seed:demo
npm run demo:verify
npm run demo:open
```

Only the first command seeds records. It targets **publiceye_demo** directly, checks the server settings before writes, and never loads an application environment file. Reruns skip existing IDs and retain manual workflow changes. No reset, collection clearing or automatic seeding occurs. Keep the generated passwords and original timestamp in `~/.publiceye-demo/accounts.json` private and outside Git. Protect that folder with your OS account permissions. The same folder holds illustrative uploads. If credentials are lost, seeding cannot restore access to existing accounts.

Verification uses a headless Chrome session on loopback ports 5200–5203 and API port 8021. It checks the original scenarios, including a pending duplicate pair and an unrated repair, so run it before acting on these examples. Opening the demo uses ports 5190–5193 and API port 8020 with a fresh local signing key. Each tab uses a separate origin to keep logins independent. Close the demo browser to stop these servers. Normal startup does not enable the demo banner or the demo-only owner photo endpoint.

* Citizen — open My reports and look for the hill access track. Inspect its timeline, compare the photographs and try feedback. Use the map to see personal reports.
* Administrator — inspect the two bus bay pothole submissions in Duplicate Reports, then verify and assign a different pending report.
* Parks & Recreation — compare newly assigned work with ongoing repairs and review deadlines and performance.
* Senior authority — inspect disputes, overdue work and department comparisons. Export the analytics and department CSVs.

The initial 50 fictional reports use approximate public landmarks. Dates are relative to first seed time. Deadlines continue to age. Disputed resolutions count as RESOLVED by stored status but remain active in authority reporting. Pending and rejected reports have no assignment.

Five existing project pictures illustrate common categories. The access track uses the US Department of Energy's public-domain SLAC landfill cleanup photographs [before](https://www.flickr.com/photos/departmentofenergy/7516257428/) and [after](https://www.flickr.com/photos/departmentofenergy/7516258368/), from different viewpoints at a different site. They illustrate the cleanup process at a different site. Missing photos are left empty.
