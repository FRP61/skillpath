# Deploy the frontend

**Status: not deployed yet.** These are the steps for the person who owns the Vercel account (creating the account and importing the repository is done by hand, not by an agent).

1. Import `FRP61/skillpath` into Vercel. Select Vite and set Root Directory to `frontend`, Build Command to `npm run build` and Output Directory to `dist`. Set Node.js to 22.x in the project settings (Settings, General).
2. Leave `VITE_API_URL` unset. Deploy and send the exact site origin (scheme and host, no trailing slash) to the backend teammate for `CORS_ORIGINS`.
3. Open `/api/ready` on the site. Once the database wakes up, expect HTTP 200 and `{"status":"ok"}`. The first rewrite forwards API paths to Render without `/api`. The second serves the SPA. Reload a goal URL to verify deep links.

## Check the session in each browser

Repeat in Chrome and Firefox DevTools and Safari Web Inspector. Use a fresh private window for each run.

1. Open the deployed site and the Network panel. Wait for readiness, then submit a goal.
2. After the first `POST /api/goals` returns 401, inspect `POST /api/session`. Its response should set the HttpOnly cookie `sid` on the site host.
3. Check the retried `POST /api/goals` request headers or Cookies tab for `sid`. Expect 201 and a roadmap request on the same host. Keep cookie values private.

## Good to know

- The first page load after a quiet period can take about a minute: the free API server sleeps and the waiting screen appears after 3 seconds.
- Vercel preview deployments have their own origin that is not in `CORS_ORIGINS`; the API accepts only the production origin you sent to the backend teammate.
- After a redeploy, a tab that was open on the old build may fail to load a lazy chunk (the skill map); a reload fixes it.
