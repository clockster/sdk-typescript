# @clockster/sdk

Official TypeScript SDK for the [Clockster Company API](https://api.clockster.com/openapi/v3.json).

Server-to-server client for a company's employees, structure, schedules, attendance, tasks and
documents. Typed from the API's OpenAPI document. No runtime dependencies.

```bash
npm install @clockster/sdk
```

Requires Node 22 or newer.

## Quickstart

One token authenticates one company. Create it under Settings → API in the web application.

```ts
import { Clockster } from '@clockster/sdk';

const clockster = new Clockster({ token: process.env.CLOCKSTER_TOKEN });

const me = await clockster.me({ throwOnError: true });

const locations = await clockster.locations.upsert({
  body: { items: [{ external_id: 'HQ', title: 'Head office' }] },
  throwOnError: true,
});

await clockster.users.upsert({
  body: {
    users: [
      {
        external_id: 'HR-1',
        first_name: 'Aisulu',
        role: 'employee',
        location_id: locations.data.data[0].id,
      },
    ],
  },
  throwOnError: true,
});

const timesheets = await clockster.timesheets.list({
  query: { date_from: '2026-08-01', date_to: '2026-08-31' },
  throwOnError: true,
});
```

Two envelopes: the client returns `{ data, error }` and the API answers `{ data }`, so rows are
`response.data.data`.

## Regions

Clockster runs in two regions, each with its own web application and API host:

| Region | Web application | API host |
|---|---|---|
| Global | `app.clockster.com` | `https://api.clockster.com`, the default |
| UZ | `uz.clockster.com` | `https://api.uz.clockster.com` |

A company lives in one region and works in that region's web application. A token works only in its
company's region; sent to the other one, it answers 401 `unauthenticated`. For a company in UZ, set
the host:

```ts
const clockster = new Clockster({
  token: process.env.CLOCKSTER_TOKEN,
  baseUrl: 'https://api.uz.clockster.com',
});
```

## Options

```ts
const clockster = new Clockster({
  token: process.env.CLOCKSTER_TOKEN,
  baseUrl: 'https://demo.clockster.com', // a demo stand instead of production
  userAgent: 'acme-hr/1.4',              // names your integration in our request log
  fetch: recording,                      // a proxy, a retrying wrapper, a recording fetch
});
```

Requests carry `clockster-typescript/<version>`, after your `userAgent` when you give one
(`acme-hr/1.4 clockster-typescript/<version>`), so our request log shows both your integration and
the client it called through. The token is read per request, so rotating it does not require a new
client.

## Refusals

Without `throwOnError` nothing throws and `data` is optional. Narrow on `error`:

```ts
const users = await clockster.users.list({ query: { per_page: 100 } });

if (users.error) {
  console.error(users.error.error.code, users.error.error.request_id);
  return;
}

console.log(users.data.data.length);
```

`error.code` is what to branch on; `error.message` is for a log; quote `error.request_id` when
asking us about a call. `422` adds `error.errors`, naming the fields.

## What is available

| Group | Operations |
| --- | --- |
| `me()` | — |
| `users` | `list` `get` `upsert` `dismiss` |
| `locations`, `departments`, `positions`, `userFilters` | `list` `get` `upsert` `delete` |
| `schedules` | `create` `get` `delete` |
| `attendance` | `list` `record` |
| `timesheets` | `list` |
| `tasks` | `list` `get` `upsert` `delete` |
| `checklists` | `list` `get` `create` `delete` |
| `documents` | `list` `get` `upsert` `delete` |
| `files` | `upload` |
| `payroll.payslips` | `list` |
| `payroll.singleAdjustments` | `list` `create` `delete` |
| `userRequests` | `list` `get` |
| `permissionTemplates` | `list` `get` |
| `webhooks` | `list` `get` `create` `update` `delete` `rotateSecret` |
| `webhooks.deliveries` | `list` `get` `redeliver` |
| `webhooks.events` | `list` |

## Paging

Listings are cursor-paged. `paginate` walks the pages and yields the rows:

```ts
import { Clockster, paginate } from '@clockster/sdk';

for await (const user of paginate((cursor) =>
  clockster.users.list({ query: { per_page: 100, cursor } }),
)) {
  console.log(user.external_id ?? user.id);
}
```

It takes a function of the cursor rather than the method, so filters go where you would put them
anyway:

```ts
for await (const mark of paginate((cursor) =>
  clockster.attendance.list({ query: { date_from: '2026-08-01', date_to: '2026-08-31', cursor } }),
)) {
  console.log(mark.id);
}
```

A refused page throws `PaginationError` rather than ending the listing quietly — a half-read
listing is not a result. A cursor is bound to the filters it was issued under; change them and
start again.

Listings answer oldest first, so a first call on a long-lived company lands years back. Ask with
`updated_since` when you want recent activity rather than all of it.

## Relations

A related object is absent unless `include` names it, and its type says so: `location?` on an
employee, `user?` on a mark. `include=location` fills it.

```ts
const users = await clockster.users.list({
  query: { include: ['location', 'department'] },
  throwOnError: true,
});

console.log(users.data.data[0]?.location?.title);
```

Every list parameter takes an array and travels comma-separated: `include`, `ids`, `locations`
and the rest.

An absent key is not the same as a null one. `null` means we know the value is empty; absent means
you did not ask.

## Webhooks

`verifyWebhook` takes the body as received and returns the event, so the only path to the event
runs through the check.

```ts
import { verifyWebhook, WebhookVerificationError } from '@clockster/sdk/webhooks';

app.post('/clockster', express.raw({ type: 'application/json' }), (request, response) => {
  try {
    const event = verifyWebhook({
      body: request.body,
      signature: request.header('X-Clockster-Signature'),
      timestamp: request.header('X-Clockster-Timestamp'),
      secret: process.env.CLOCKSTER_WEBHOOK_SECRET,
    });

    response.sendStatus(202);
    queue.push(event);
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      return response.sendStatus(400);
    }

    throw error;
  }
});
```

- Pass the **raw bytes**. Re-serialising a parsed object does not reproduce what was signed.
- Answer **2xx quickly** and do the work afterwards; a timeout is retried.
- Deduplicate on **`id`**. The same event may arrive twice.
- Branch on **`event`** with a `default`. It is a `WebhooksEvent`, exported from `@clockster/sdk`:
  one of the names this version knows, or one the API added since.

Deliveries older than five minutes are refused as replays; `toleranceSeconds` changes that.

## Compatibility

From 1.0.0 this package follows semantic versioning.

- Within 1.x nothing you call or name is removed, and no type narrows. A type renamed in a later 1.x keeps its
  old name as a deprecated alias until 2.0.
- New operations, fields, parameters, enum values and webhook events arrive in minor releases. Code that switches
  on an enum value or an event name keeps a default branch: the API adds values without a new major.
- Raising the minimum Node version (now 22) ships in a minor release and is announced in the changelog.
- Requests are not retried unless you turn retries on.
- A webhook's `data` stays the object the API sends. Typed data, when it comes, arrives beside it without a break.
- The API itself changes on the server: those changes reach you whether or not you update, and each release's
  «Changed in the API» lists them.

## Versioning

The version is this package's own, independent of the API's. This package targets Company API v3; a
new API version is a major release here, not a second package.

## Development

`src/generated` is produced from `openapi/company-v3.json` and committed, so an API change appears
in review as the lines of the client it moves.

```bash
npm run spec        # refresh the specification from the deployed API
npm run generate    # regenerate the client from it
npm run typecheck
npm test
```

CI checks that the committed client is what the committed specification produces, and that every
operation is reachable on it. Drift against the deployed API is checked nightly.

When a regeneration renames an exported type, add the old name and the new one to
`scripts/renamed-exports.json`; `npm run generate` keeps the old name as a deprecated alias.

## Licence

MIT. See [LICENSE](LICENSE).
