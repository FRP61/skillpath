# Deploy the frontend

**Status: deployed** at https://skillpath-lyart-beta.vercel.app; a push to `main` deploys it. These are the steps for the person who owns the Vercel account (creating the account and importing the repository is done by hand, not by an agent).

1. Import `FRP61/skillpath` into Vercel. Select Vite and set Root Directory to `frontend`, Build Command to `npm run build` and Output Directory to `dist`. Set Node.js to 22.x in the project settings (Settings, General).
2. Leave `VITE_API_URL` unset. Deploy and send the exact site origin (scheme and host, no trailing slash) to the backend teammate for `CORS_ORIGINS`.
3. Open `/api/ready` on the site. Once the database wakes up, expect HTTP 200 and `{"status":"ok"}`. The first rewrite forwards API paths to Render without `/api`. The second serves the SPA. Reload a goal URL to verify deep links.

## Check the session in each browser

Repeat in Chrome and Firefox DevTools and Safari Web Inspector. Use a fresh private window for each run.

1. Open the deployed site and the Network panel. Wait for readiness, then submit a goal.
2. After the first `POST /api/goals` returns 401, inspect `POST /api/session`. Its response should set the HttpOnly cookie `sid` on the site host.
3. Check the retried `POST /api/goals` request headers or Cookies tab for `sid`. Expect 201 and a roadmap request on the same host. Keep cookie values private.

## Results, 24 December 2026

These measurements predate the switch to a new Render API server on 26 December 2026 (PR #36). No post-switch cold start or cookie measurements are documented here.

- **Cold start:** 68 s. The first `GET /api/ready` after 20 quiet minutes answered 200 after 68 s (one measurement; an earlier one gave 63 s).
- **Cookie:** `POST /api/session` sets `sid` with `HttpOnly; Secure; SameSite=lax; Path=/; Max-Age=31536000`.
- **Chromium 156** (the desktop app's built-in browser, not Chrome itself): goals and progress were still there hours later, `GET /api/me/today` answered 200, and scripts could not read `sid`. Not the private-window run above.

## Browser coverage

- **Firefox, Safari and a real phone:** Artur reported no problems using the site. Cookie attributes were not inspected there, and device models and versions were not recorded.
- **Not confirmed:** Chrome itself, and the private-window run above in any browser.

## Good to know

- The first page load after a quiet period can take about a minute: the free API server sleeps and the waiting screen appears after 3 seconds.
- Vercel preview deployments have their own origin that is not in `CORS_ORIGINS`; the API accepts only the production origin you sent to the backend teammate.
- After a redeploy, a tab that was open on the old build may fail to load a lazy chunk (the skill map); a reload fixes it.
