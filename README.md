# worker-kit

Shared parts for Cloudflare Workers built on [Hono](https://hono.dev) 5 (4.13.28 and later also work): Access logins, identity cards, safe forwarding to one origin, blocked paths, pages, and test helpers. It holds only what Hono and its middleware do not already have.

## Install

The branch `release` always holds the newest release, already built. Name that branch, not a version:

```json
"dependencies": {
  "hono": "5.0.5",
  "worker-kit": "github:Xopher00/worker-kit#release"
}
```

npm writes the build it saw last into `package-lock.json`. So every build runs a second line, which takes the newest one:

```sh
npm ci --ignore-scripts
npm update worker-kit --ignore-scripts
```

Run your own tests after that, before the deploy: they decide whether a new release goes live.

## Use

A Worker in front of a service that Vercel protects:

```js
import { Hono } from "hono";
import { blockPaths, forward, identityCard } from "worker-kit";

const app = new Hono();
app.use("*", blockPaths(["/admin"]), identityCard((c) => c.env.ORIGIN_TOKEN));
app.all("*", (c) =>
  forward(c.req.raw, {
    origin: c.env.ORIGIN_URL,
    card: c.get("card"),
    headers: { "x-client-ip": c.req.header("cf-connecting-ip") },
  }),
);
export default app;
```

A page for one person, behind Cloudflare Access:

```js
app.use("*", accessLogin((c) => ({ aud: c.env.ACCESS_AUD, email: c.env.OWNER_EMAIL })));
app.get("/", async (c) => page("Status", html`<p>Hello ${(await c.get("access").getIdentity())?.email}</p>`));
```

| Export | What it does |
|---|---|
| `accessLogin(settings, { refuse })` | Admits only what Cloudflare Access admitted, read from [`ctx.access`](https://developers.cloudflare.com/workers/configuration/cloudflare-access/). `aud` is one audience or several. `email`, when named, admits only that person, and a missing value refuses everyone. Answers 401 without a login for this audience, 403 to another person, 503 when a setting is missing or a named person's identity cannot be read, or what `refuse(status)` returns. Cloudflare's own object is in `c.get("access")`; its `getIdentity()` gives the person, undefined for a service token. Pass the execution context to `app.fetch` |
| `identityCard(binding)` | Gets a token from an `oidc_tokens` binding into `c.get("card")`. Answers 503 without one. `getCard(binding)` does the same outside a request and gives `null` |
| `checkVercelCard(card, { team })` | Checks the OIDC token that Vercel gives a function of that team, against the team's published keys. Gives `{ subject }`, which names the project and environment, or `{ reason }`. Compare the subject with the ones you trust: a genuine card alone admits every project of the team |
| `forward(request, options)` | Passes the request on to one fixed origin. See below |
| `blockPaths(list)` | Answers 404 for the listed paths, in lower case, and all below them, however they are spelled |
| `sameSecret(given, expected)` | Compares two secrets in constant time |
| `page(title, body, options)`, `button(action, label, fields)` | An HTML page that is not cached, and a button that posts. Values are escaped |

### `forward`

The origin never comes from the request. Headers a client could use to claim an address, a proxy or a login are dropped, and so are Cloudflare's cookies. In the answer, headers that name the backend are dropped, and a redirect to the origin points to the public address. A WebSocket passes through. A request with `x-vercel-…` in the query string is a 400, because Vercel reads its bypass controls there too. An origin out of reach is a 502.

| Option | Meaning |
|---|---|
| `origin` | `https://host`, with no path |
| `card` | The identity card |
| `path` | The path at the origin, when it differs from the request's |
| `allowHeaders` | Only these request headers pass |
| `dropHeaders` | A pattern of further request headers that do not pass |
| `headers` | Headers to set, in place of the client's |
| `cookies` | `"none"` keeps the origin's cookies from the client |
| `unreachable` | What to answer when the origin does not answer, in place of the 502 |

Use Hono's own `csrf` and `bodyLimit` for forms and body sizes. Refuse plain HTTP in the zone's settings (`always_use_https`), not in the Worker.

## Tests of a Worker

`worker-kit/vitest` runs them in Cloudflare's own runtime with local stores. No test reaches a live resource.

```js
// vitest.config.mjs
import { defineConfig } from "vitest/config";
import { workerTests } from "worker-kit/vitest";

export default defineConfig({ plugins: [workerTests()] });
```

`worker-kit/testing` has `fakeCard()` and `accessContext(aud, email)`, which stands in for an Access login:

```js
await app.request("https://x.example/", {}, env, accessContext("aud", "owner@example.com"));
await worker.fetch(request, env, accessContext("aud", "owner@example.com", createExecutionContext()));
```

A test that goes through `exports.default.fetch` cannot be given a login. Install `vitest` and `@cloudflare/vitest-plugin` for these.

## Release

Raise `version` in `package.json`, merge it, and start the workflow `release` on `main`: with its button, or with `gh workflow run release.yml -R Xopher00/worker-kit`. It checks, makes the tag `v<version>`, attaches the built package to a numbered release, and puts it on the branch `release`. A service gets it at its next deploy.

A change that would break callers must not go to `release`. It gets a branch `release-2`, and a service moves there on purpose. The workflow has to learn that branch first.
