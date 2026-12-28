# Private Cloudflare usage dashboard

The existing PartyBoard Worker serves /admin/usage directly. No link in the
public game UI and no analytics data in GitHub Pages. It is disabled until all
three encrypted Worker secrets are installed.

1. In Cloudflare, create a token restricted to your account with **Account Analytics: Read**.
   Do not reuse the deployment token. See https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token/
2. Find the account ID in Workers & Pages overview.
3. Set the following Worker secrets using the local trusted terminal (paste
   each value only into the interactive prompt, never into git or chat):

```powershell
cd D:\Projects\games\PartyBoard\apps\server
npx wrangler secret put CF_ANALYTICS_TOKEN
npx wrangler secret put CF_ACCOUNT_ID
npx wrangler secret put CF_USAGE_PASSWORD
```

Use a unique random 32+ character password (including punctuation) (e.g. 32 random bytes
encoded as hex). Sign in with username owner and this password. Do not put
the password in a URL. Without a valid password configuration requests receive 404. Once a password is set, authenticated users can diagnose missing analytics configuration. Properly configured
requests without credentials receive 401. Use HTTPS.

Deploy the updated Worker by the existing production workflow. Open its
workers.dev address followed by /admin/usage. The production dashboard will
not be live before the secrets are set and the updated Worker is deployed.

Analytics: daily UTC account-level Worker requests versus the free plan's
100,000/day, PartyBoard-specific requests/errors/subrequests and CPU percentiles,
previous day, and account-level Durable Object invocation count and storage peak.
Durable Object metrics differ from billed WebSocket requests. These are
observability metrics, not invoice totals. Unavailable data displays as —
rather than reported as zero. No automatic polling; refresh manually.

References:
- https://developers.cloudflare.com/analytics/graphql-api/tutorials/querying-workers-metrics/
- https://developers.cloudflare.com/durable-objects/observability/metrics-and-analytics/
- https://developers.cloudflare.com/workers/platform/pricing/
