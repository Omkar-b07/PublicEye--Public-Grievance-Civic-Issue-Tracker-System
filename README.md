# PublicEye · Civic issue tracker

PublicEye connects residents with the teams responsible for fixing local problems. A resident can pin a pothole on a map, follow its repair and challenge a resolution if the road is still unsafe. Each handoff leaves a record of who needs to act next.

**[Open PublicEye](https://public-eye-public-grievance-civic-i-ten.vercel.app/login)** · [Try the demo](#try-the-demo) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Local setup](#local-setup) · [API guide](backend/README.md)

[![PublicEye sign-in page with a city illustration and four demo roles](docs/screenshots/login.webp)](https://public-eye-public-grievance-civic-i-ten.vercel.app/login)

## Try the demo

**No account required.** Choose a role below or use **Explore PublicEye** on the sign-in page.

| Open a dashboard | What to try |
| --- | --- |
| [Citizen](https://public-eye-public-grievance-civic-i-ten.vercel.app/demo?role=citizen) | Choose a reporting category, submit a sample issue, switch between cards and a map, then inspect a resolution. |
| [Admin](https://public-eye-public-grievance-civic-i-ten.vercel.app/demo?role=admin) | Compare the two bus-stop pothole reports, verify one and assign a team. |
| [Department](https://public-eye-public-grievance-civic-i-ten.vercel.app/demo?role=department) | Sort assignments by deadline, start work, add repair notes and check the work history. |
| [Senior authority](https://public-eye-public-grievance-civic-i-ten.vercel.app/demo?role=senior_authority) | Review a disputed repair, compare departments and download a filtered CSV. |

### Follow one complaint through all four roles

1. Open the **Admin** demo. Verify **Pothole beside the bus stop** and assign it to **Roads & Sidewalks**.
2. Use the **role selector at the top of the same tab** to switch to **Department**. Select **Start work**, then **Mark resolved**. Add a note and confirm.
3. Switch to **Citizen**, open the same report and dispute the resolution.
4. Switch to **Senior authority** and open **Disputed Complaints**. Review the timeline, choose **Reopen** and explain what still needs repair.

Each tab starts with 18 fictional complaints. Changes stay in memory until you reset, refresh or leave the demo. Role switching grants no access to live accounts or records. Deletion, GPS and address lookup are disabled in the demo. Use fictional details only. [How demo isolation works](frontend/src/demo/README.md)

## Screenshots

The dashboard views below use fictional records. Open a dashboard image to inspect it at full size. The sign-in screenshot shows the layout with optional providers disabled.

| Citizen · reporting shortcuts | Administrator · verification queue |
| --- | --- |
| [![Citizen portal showing illustrated issue categories and recent reports](docs/screenshots/citizen.webp)](docs/screenshots/citizen.webp) | [![Admin dashboard with status cards, filters and verification actions](docs/screenshots/admin.webp)](docs/screenshots/admin.webp) |
| **Department · assignments and deadlines** | **Senior authority · service overview** |
| [![Department queue showing assigned work and deadlines](docs/screenshots/department.webp)](docs/screenshots/department.webp) | [![Senior authority dashboard with complaint totals and service metrics](docs/screenshots/authority.webp)](docs/screenshots/authority.webp) |

<details>
<summary>View analytics, department performance, dispute review and mobile layout</summary>

### Analytics and reporting

![Authority analytics with date and department filters, monthly reports and complaint categories](docs/screenshots/analytics.webp)

### Department performance

![Assigned and resolved work, resolution time and citizen ratings](docs/screenshots/performance.webp)

### Dispute review

![A senior reviewer reads a resident’s dispute and the recorded repair history before making a decision](docs/screenshots/dispute.webp)

### Mobile citizen dashboard

<img src="docs/screenshots/mobile.webp" width="320" alt="Mobile citizen dashboard with category shortcuts and bottom navigation">

</details>

## Features

### Reporting and case management

- **Citizen portal** — Submit a title, description, category, priority and map pin. Attach an optional photo, use device location with permission, look up an address or enter a landmark manually. Search personal reports, filter by status, upvote and give a one-to-five-star rating with comments or dispute a resolution.
- **Admin dashboard** — Filter by status, category and priority. Compare potential duplicates, verify or reject submissions, assign verified reports, review department workloads and search the user directory. Copy full report IDs, open locations in OpenStreetMap and confirm destructive actions.
- **Department dashboard** — Separate newly assigned work from repairs already underway. Search and sort queues, monitor deadlines, escalate work, record resolution remarks and attach a repair photo. Review before-and-after images, the activity timeline and performance metrics.
- **Senior authority dashboard** — Filter by submission date and department, investigate overdue work, escalate eligible complaints in batches and record decisions. Reopen disputed repairs or intervene to resolve them. Export aggregate analytics and department comparisons with spreadsheet formula protection.

The report form supports Roads & Sidewalks, Water & Plumbing, Sanitation & Waste, Street Lighting, Parks & Recreation, Public Safety and Other.

### Complaint lifecycle

```mermaid
flowchart LR
    P[Pending] -->|Verify| V[Verified]
    P -->|Reject| X[Rejected]
    V -->|Assign| W[In progress]
    W -->|Complete repair| R[Resolved]
    W -->|Escalation or overdue review| A[Senior review]
    R -->|Citizen disputes| A
    A -->|Reopen disputed repair| W
    A -->|Intervene| R
```

Assignment sets `IN_PROGRESS`. Starting work records a separate timestamp. Disputes and escalations are review flags, so a disputed resolution remains visible as active work in the authority dashboard.

Deadlines run from submission. **High** priority allows 24 hours, **medium** 72 hours and **low** 120 hours. Reopening preserves the original deadline. Reporting includes completion rate, average resolution time, on-time resolution percentage and citizen satisfaction. [Metric definitions and CSV rules](docs/operations.md#senior-authority-reporting)

### Accounts, privacy and storage

- Email and password registration signs in new citizens immediately. Profile settings support name and phone updates. Staff roles require separate provisioning.
- Google Identity Services is optional. The API verifies the Google credential and identifies accounts by subject. Matching email addresses alone never merge accounts.
- Password recovery uses a single-use link valid for 15 minutes. A successful reset invalidates earlier sessions and triggers a confirmation email. Brevo HTTPS and SMTP support branded HTML and plain text.
- The Express API checks JWTs, stored roles, ownership and department assignments. It rate-limits authentication requests and restricts production browser origins. Passwords are hashed with bcryptjs.
- New complaint and repair images are validated, stripped of metadata, resized to fit 1600 × 1600 and stored as WebP in MongoDB. Authenticated routes serve images separately from report JSON. Legacy uploads require their original files.

The browser stores the JWT in local storage. Logout clears it locally and other tabs refresh. A copied token can remain valid until expiry or password reset. Outside the demo, address lookup sends the selected coordinates to Nominatim. OpenStreetMap supplies map tiles.

## Architecture

The React frontend runs on Vercel. The Express API runs in a Node.js Docker container on Render and connects to MongoDB Atlas.

```mermaid
flowchart LR
    UI[React + Vite] -->|Signed-in requests| API[Express REST API]
    UI -->|Demo only| D[In-memory sample data]
    UI --> M[Leaflet + OpenStreetMap]
    API -->|Mongoose| DB[(MongoDB Atlas)]
    API --> G[Google ID verification]
    API --> E[Brevo HTTPS or SMTP]
```

### Main components

| Area | Source | Responsibility |
| --- | --- | --- |
| Navigation and session | [App](frontend/src/App.jsx) · [AuthContext](frontend/src/context/AuthContext.jsx) · [MainLayout](frontend/src/layouts/MainLayout.jsx) | React Router guards, session restoration, role redirects and responsive navigation |
| Account screens | [Credentials](frontend/src/components/Credentials.jsx) · [GoogleButton](frontend/src/components/GoogleButton.jsx) · [Recovery](frontend/src/pages/Recovery.jsx) | Login, signup, Google sign-in and password reset |
| Citizen experience | [Dashboard](frontend/src/pages/Dashboard.jsx) · [ReportIssue](frontend/src/pages/ReportIssue.jsx) · [IssueDetail](frontend/src/pages/IssueDetail.jsx) | Submission, search, feedback and dispute actions |
| Maps and photos | [MapComponent](frontend/src/components/MapComponent.jsx) · [ImageUploader](frontend/src/components/ImageUploader.jsx) · [ReportPhoto](frontend/src/components/ReportPhoto.jsx) | Leaflet maps, image selection and authenticated image retrieval |
| Administration | [Admin](frontend/src/pages/Admin.jsx) · [AdminViews](frontend/src/components/AdminViews.jsx) | Verification, assignments, workloads and user directory |
| Field work | [Department](frontend/src/pages/Department.jsx) · [DepartmentWork](frontend/src/components/DepartmentWork.jsx) | Work queues, repair evidence and history |
| Oversight | [SeniorAuthority](frontend/src/pages/SeniorAuthority.jsx) · [AuthorityReview](frontend/src/components/AuthorityReview.jsx) · [Reporting utilities](frontend/src/utils/authority.js) | Disputes, Recharts dashboards, SLA calculations and CSV exports |
| Data access | [Axios client](frontend/src/api/axios.js) · [Issues API](frontend/src/api/issuesApi.js) · [Demo store](frontend/src/demo/store.js) | API requests and the separate in-memory demo adapter |
| Server | [Startup](backend/server.js) · [Express app](backend/app.js) · [Routes](backend/routes) · [Auth middleware](backend/middleware/auth.js) | Runtime checks, request validation, permissions and workflow endpoints |
| Persistence | [User](backend/models/User.js) · [Issue](backend/models/Issue.js) · [Upvote](backend/models/Upvote.js) | Accounts, assignments, photos, work history, feedback and votes |
| Backend services | [Image processing](backend/utils/imageUpload.js) · [Deadlines](backend/utils/sla.js) · [Duplicate detection](backend/utils/duplicateDetection.js) · [Recovery mail](backend/utils/recovery.js) | Multer and Sharp uploads, service deadlines, similarity checks and email delivery |

## Local setup

```sh
git clone https://github.com/Omkar-b07/PublicEye--Public-Grievance-Civic-Issue-Tracker-System.git
cd PublicEye--Public-Grievance-Civic-Issue-Tracker-System
```

Use Node.js 22.13 or later in the 22.x line and a running MongoDB instance. The tests use a local MongoDB 8 executable. Keep existing environment files when upgrading.

1. Install the locked packages from the repository root.

   ```sh
   npm ci --prefix backend
   npm ci --prefix frontend
   ```

2. For a fresh development checkout, create the environment files. These commands stop if the destination already exists. The first writes a new JWT secret directly to the ignored backend file.

   ```sh
   node -e "const fs=require('node:fs'); const key=require('node:crypto').randomBytes(32).toString('hex'); fs.writeFileSync('backend/.env',fs.readFileSync('backend/.env.example','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+key),{flag:'wx'})"
   node -e "const fs=require('node:fs'); fs.copyFileSync('frontend/.env.example','frontend/.env',fs.constants.COPYFILE_EXCL)"
   ```

3. Confirm `MONGODB_URI` points to your development database. Start the API and frontend in separate terminals.

   ```sh
   npm run dev --prefix backend
   ```

   ```sh
   npm run dev --prefix frontend
   ```

4. Open [PublicEye locally](http://localhost:5173). The API defaults to port 8000. Sign up with a full name, email, password and confirmation. A phone number is optional. Signup signs you in immediately.

Normal startup leaves the database unseeded. The browser demo works independently of MongoDB. Public accounts always start as citizens. Existing staff can use their original email and password. For a fresh database, an authorised database operator must provision staff roles separately after checking each user's identity. There is no public role-selection endpoint.

### Configuration and deployment

| Location | Settings |
| --- | --- |
| [Frontend environment](frontend/.env.example) | Set `VITE_API_URL` to the public API origin before building. Vite includes this value in the browser bundle. |
| [Backend environment](backend/.env.example) | Configure `MONGODB_URI`, `JWT_SECRET` and `CLIENT_ORIGINS`. Keep credentials on the server. |
| Optional integrations | Set `GOOGLE_CLIENT_ID` for Google sign-in. Recovery requires `FRONTEND_URL`, `MAIL_FROM` and credentials for the selected `EMAIL_PROVIDER`. |
| [Vercel](frontend/vercel.json) | Use root `frontend`, build command `npm run build` and output directory `dist`. The rewrite handles direct links. |
| [Render](backend/Dockerfile) | Use Docker with root `backend`. Check `/health/live` for the process and `/health/ready` for database connectivity. |

See the [operations guide](docs/operations.md) for Google setup, email, Docker Compose, upgrade precautions and the [optional 50-report local database demo](docs/operations.md#local-database-demo). The [backend guide](backend/README.md) lists endpoints, permissions, upload limits and production checks.

## Verification

Run from the project root after installing both sets of dependencies. The frontend route checks use the built files, so run the build before frontend tests.

```sh
npm run build --prefix frontend
npm run lint --prefix frontend
npm test --prefix backend
npm test --prefix frontend
npm audit --prefix backend
npm audit --prefix frontend
```

Tests require `mongod` on the path or `MONGOD_BIN` pointing to the executable, and installed Chrome or `BROWSER_CHANNEL=msedge`. Browser tests use loopback port 5243 and save screenshots in ignored `frontend/test-results/`. The test fixture creates a separate database process and upload directory, then removes its temporary directory. It never reads the application database URI.

The tests cover legacy and new logins, invalid credentials, duplicate signups, reset expiry and reuse, CORS, rate limits, all four roles, session restoration, logout, demo isolation and reset, maps, uploads, upvotes, analytics, escalation, feedback and mobile layouts. Test Google credentials are locally signed and verified by the Google library with a test public key. The workflow test intercepts the Google widget, geocoding and map tiles. Reset email is captured locally. Check real Google consent, email delivery, maps and device location permissions in your configured environment before release.
