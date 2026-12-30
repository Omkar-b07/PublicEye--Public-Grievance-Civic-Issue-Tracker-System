# Interactive demo

Open Explore PublicEye on the login page, or visit /demo?role=admin. No credentials or server configuration are required.

1. Verify “Pothole beside the bus stop” and assign it to Roads & Sidewalks.
2. Switch to Department with the top selector. The department follows the latest assignment. Start work and mark the issue resolved.
3. Switch to Citizen and open the report to rate or dispute the resolution.
4. Switch to Senior authority to review disputes and overdue reports.

Reset or reload to restore all 18 fictional reports. Each tab starts independently.
Sample coordinates are illustrative. Use fictional details and images only.
OpenStreetMap still serves map tiles. The demo hides GPS and address lookup controls.

The demo uses the same dashboard components with an in-memory router and a local
Axios adapter. The adapter rejects unsupported operations including deletion.
Normal sign-in, token storage and the API are separate. Role switching simulates
the workflow and grants no server permissions. This exercise does not test
production authentication, SLA enforcement or server-side upload validation.

Run from frontend after npm ci and npm run build with node tests/demo.mjs.
Set CHROMIUM_PATH to a Chromium executable or BROWSER_CHANNEL to a Playwright
browser channel if Chrome is unavailable.
