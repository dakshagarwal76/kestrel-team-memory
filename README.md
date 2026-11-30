# Kestrel Pay team memory

Internal wikis and Slack decisions disagree. This site answers which one to follow.

A general question such as “What is Docker?” does not search the company pages. A question about a named service retrieves only that service, so `payments-api` and `payouts-api` stay apart. “What is the process now?” uses the latest substantive decision. A formatting pass that still prints an old value is flagged, not followed. A question about the payments outage uses 7 April 2025, the date of that incident.

The reference date is 30 November 2026. The company and the people in the corpus are fictional.

## Run locally

```powershell
npm install
npm run check
npm run dev
```

`npm run check` compares the site engine with a saved set of answers from the Python engine. `npm run build` runs that check before the production build.

## Deploy

The repository is ready for Vercel. Import it here:

https://vercel.com/new/clone?repository-url=https://github.com/dakshagarwal76/kestrel-team-memory

Framework preset: Next.js. Build command: `npm run build`. No environment variables. Vercel builds the site on its own machines. The local Vercel CLI cannot finish a build on this Windows account because the builder needs a symlink and Windows asks for an administrator.

## Data

`data/documents.jsonl` is the wiki and chat corpus. `data/ground_truth.json` records the company events used to resolve “the outage” and “the cloud migration”. `data/parity.json` is the answer check, not something the site reads at request time.
