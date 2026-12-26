# worker-kit

Shared parts for Cloudflare Workers built on [Hono](https://hono.dev) 5 (4.13.28 and later also work): login checks, identity cards, safe forwarding to one origin, blocked paths, pages, and test helpers. It holds only what Hono and its middleware do not already have.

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
import { blockPaths, edgeGuard, forward, identityCard } from "worker-kit";

const app = new Hono();
app.use("*", edgeGuard(), blockPaths(["/admin"]), identityCard((c) => c.env.ORIGIN_TOKEN));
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
app.use("*", accessLogin((c) => ({ team: c.env.ACCESS_TEAM_DOMAIN, aud: c.env.ACCESS_AUD, email: c.env.OWNER_EMAIL })));
app.get("/", (c) => page("Status", html`<p>Hello ${c.get("accessPayload").email}</p>`));
```

| Export | What it does |
|---|---|
| `accessLogin(settings)` | Checks the Access login with `@hono/cloudflare-access`. `team` is `<team>.cloudflareaccess.com`. `aud` is one audience or several. `email`, when set, admits only that person. Answers 401 without a valid login, 403 to another person, 503 when a setting is missing or the signing keys cannot be read. The claims are in `c.get("accessPayload")` |
| `identityCard(binding)` | Gets a token from an `oidc_tokens` binding into `c.get("card")`. Answers 503 without one. `getCard(binding)` does the same outside a request and gives `null` |
| `edgeGuard()` | Refuses plain HTTP, requests that did not come through Cloudflare, and `x-vercel-…` in the query string |
| `forward(request, options)` | Passes the request on to one fixed origin. See below |
| `blockPaths(list)` | Answers 404 for the listed paths, in lower case, and all below them, however they are spelled. `isBlockedPath` is the bare check |
| `sharedSecret({ header, value, refuse })` | Compares a header with a secret in constant time. Answers 401, or what `refuse` returns. `sameSecret` is the bare check |
| `page(title, body, options)`, `button(action, label, fields)` | An HTML page that is not cached, and a button that posts. Values are escaped |
| `log(event, fields)` | One JSON line for Workers Logs |

### `forward`

The origin never comes from the request. Headers a client could use to claim an address, a proxy or a login are dropped, and so are Cloudflare's cookies. In the answer, headers that name the backend are dropped, and a redirect to the origin points to the public address. A WebSocket passes through. An origin out of reach is a 502.

| Option | Meaning |
|---|---|
| `origin` | `https://host`, with no path |
| `card` | The identity card |
| `path` | The path at the origin, when it differs from the request's |
| `allowHeaders` | Only these request headers pass |
| `dropHeaders` | A pattern of further request headers that do not pass |
| `headers` | Headers to set, in place of the client's |
| `cookies` | `"none"` keeps the origin's cookies from the client |
| `fetcher` | Used in place of `fetch`, for tests |

Use Hono's own `csrf` and `bodyLimit` for forms and body sizes.

## Tests of a Worker

`worker-kit/vitest` runs them in Cloudflare's own runtime with local stores. No test reaches a live resource.

```js
// vitest.config.mjs
import { defineConfig } from "vitest/config";
import { workerTests } from "worker-kit/vitest";

export default defineConfig({ plugins: [workerTests()] });
```

`worker-kit/testing` has `fakeCard()` and `accessTeam(name)`, which signs Access logins. Install `vitest`, `@cloudflare/vitest-plugin` and `jose` for these.

## Release

Raise `version` in `package.json`, commit, and push the tag `v<version>`. The release workflow checks, attaches the built package to a numbered release, and puts it on the branch `release`. A service gets it at its next deploy.

A change that would break callers must not go to `release`. It gets a branch `release-2`, and a service moves there on purpose. The workflow has to learn that branch first.
