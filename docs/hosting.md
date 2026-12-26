# Deployment and free-tier operations

Last reviewed against the official docs on 2026-12-26. Free allowances can
change; confirm them in the Cloudflare dashboard at deployment.

## Verified model

Workers Free supports **SQLite-backed Durable Objects**. The project requires
no external database. A Durable Object owns each room; a migration with
`new_sqlite_classes` provisions it. The WebSocket Hibernation API keeps socket
connections open even when the object sleeps, avoiding idle duration charges.

Current allowances from the linked official pricing pages:

| Meter | Workers Free |
| --- | ---: |
| Incoming Worker requests | 100,000/day |
| Durable Object billed requests | 100,000/day |
| Durable Object duration | 13,000 GB-s/day |
| SQLite rows read | 5,000,000/day |
| SQLite rows written | 100,000/day |
| Total stored SQLite data | 5 GB |

These are account-wide, not per-room. Incoming WebSocket messages count toward
Durable Object requests at the documented 20:1 billing ratio; connection setup,
alarms and data writes also cost quota. WebSocket output messages are not billed
as requests. A room which is idle and eligible for hibernation does not incur
duration billing. Limits reset daily at 00:00 UTC. A limit breach can interrupt
service rather than upgrading an account. Stay on Workers Free and review
actual dashboard usage after a match.

Do not infer a maximum simultaneous player count from the allowance table:
resource use varies with board size, match duration, number of actions,
reconnects, alarms, and room state serialization. The end-to-end match test
attaches its **local** elapsed time and action count; this is not a measurement
of Cloudflare production billing. Test a real deployed room using normal play,
then inspect Workers & Pages analytics and Durable Object SQLite metrics before
announcing capacity.

## Worker deployment (owner action)

1. Log in to the Cloudflare dashboard and select the intended account.
2. Confirm Workers Free, create/enable a workers.dev subdomain if necessary,
   and ensure that the account permits SQLite-backed Durable Objects.
3. From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --dir apps/server exec wrangler login
pnpm --dir apps/server exec wrangler deploy --var "ALLOWED_ORIGINS:https://deokma.github.io"
```

Use the **origin** (scheme and domain only) of the real Pages site, without its
`/PartyBoard/` path. Add other trusted frontend origins using the server
configuration if needed. Do not configure `*` in production.
The Workers endpoint must be HTTPS; record the exact URL Wrangler prints.
Do not place credentials in the repository or frontend JavaScript.

For repeat CI deployment, create a narrowly scoped account API token for Worker
deployment, including the permissions required to deploy Durable Object
migrations. Configure repository/environment secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`, and the repository variable `ALLOWED_ORIGINS`. The
manually launched **Deploy PartyBoard Worker** workflow builds from the
repository and invokes Wrangler. The workflow never changes the billing plan.

## GitHub Pages

Create/use a public GitHub repository named `PartyBoard`, then in Settings →
Pages set the source to GitHub Actions. Configure the repository variable
`VITE_API_URL` to the exact HTTPS URL from the Worker deployment. The
**Publish PartyBoard Pages** workflow runs on main pushes (or manually),
builds the site and publishes its static assets with the official Pages
actions. It does not publish a frontend with no API URL configured. The site
should appear at `https://<account>.github.io/PartyBoard/`. Use hash routes
for sharing room links.

For a different repository name or custom domain, adjust Vite's production
base to match the deployment subpath. Configure the new origin on the Worker.

## Acceptance checklist

- Check the static web page opens, and no browser calls target localhost.
- On the host, create a room. Join from a phone via its QR/link and a second
  device using the four-character code.
- Confirm the second phone can join over mobile data (not the host Wi-Fi).
- Start a match, perform tile/follower actions, refresh a controller and
  verify the same identity and current board return.
- Confirm origin restrictions, isolated room access, and host authorization.
- Observe quota metrics with ordinary play; do not artificially flood the
  service.
- Preserve the deployment URLs and a record of what was actually tested.

Official references: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/),
[Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/),
[Hibernation API](https://developers.cloudflare.com/durable-objects/best-practices/websockets/),
[SQLite migrations](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/),
[GitHub Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
