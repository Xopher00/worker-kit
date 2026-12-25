import { Hono } from "hono";
import { afterEach, expect, it, vi } from "vitest";
import { type AccessSettings, accessLogin } from "../src/index.js";
import { accessTeam, type AccessTeam } from "../src/testing.js";

const AUD = "aud-1";
const OWNER = "owner@example.com";
let names = 0;

async function team(): Promise<{ team: AccessTeam; certRequests: () => number }> {
  const made = await accessTeam(`team${++names}`);
  const fetched = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => made.certs(String(input)) ?? new Response(null, { status: 404 }));
  return { team: made, certRequests: () => fetched.mock.calls.length };
}

afterEach(() => vi.restoreAllMocks());

function ask(settings: AccessSettings, login?: string) {
  const app = new Hono();
  app.use("*", accessLogin(() => settings));
  app.get("/", (c) => c.text(c.get("accessPayload").email ?? "no email"));
  return app.request("https://x.example/", { headers: login ? { "cf-access-jwt-assertion": login } : {} });
}

it("admits a valid login and gives its claims", async () => {
  const { team: t } = await team();
  const answer = await ask({ team: t.domain, aud: AUD }, await t.login({ aud: AUD, email: OWNER }));
  expect([answer.status, await answer.text()]).toEqual([200, OWNER]);
});

it("fetches the signing keys once for several requests", async () => {
  const { team: t, certRequests } = await team();
  const login = await t.login({ aud: AUD });
  for (let i = 0; i < 3; i++) expect((await ask({ team: t.domain, aud: AUD }, login)).status).toBe(200);
  expect(certRequests()).toBe(1);
});

it("refuses no login, an expired one, and one for another application, from another issuer or signed by another key", async () => {
  const { team: t } = await team();
  const other = await accessTeam(t.domain.split(".")[0]);
  const settings = { team: t.domain, aud: AUD };
  const logins = [
    undefined,
    "not-a-login",
    await t.login({ aud: AUD, expiresIn: -120 }),
    await t.login({ aud: "aud-2" }),
    await t.login({ aud: AUD, issuer: "https://evil.cloudflareaccess.com" }),
    await other.login({ aud: AUD }),
  ];
  for (const login of logins) expect((await ask(settings, login)).status).toBe(401);
});

it("admits only the person named", async () => {
  const { team: t } = await team();
  const settings = { team: t.domain, aud: AUD, email: OWNER };
  expect((await ask(settings, await t.login({ aud: AUD, email: "Owner@Example.com" }))).status).toBe(200);
  expect((await ask(settings, await t.login({ aud: AUD, email: "guest@example.com" }))).status).toBe(403);
  expect((await ask(settings, await t.login({ aud: AUD }))).status).toBe(403);
});

it("refuses everyone when a setting is missing", async () => {
  const { team: t } = await team();
  const login = await t.login({ aud: AUD, email: OWNER });
  for (const settings of [
    { team: undefined, aud: AUD },
    { team: t.domain, aud: undefined },
    { team: t.domain, aud: [] },
    { team: t.domain, aud: AUD, email: "" },
  ]) expect((await ask(settings, login)).status).toBe(503);
});

it("refuses when the signing keys cannot be read", async () => {
  const t = await accessTeam(`team${++names}`);
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
  expect((await ask({ team: t.domain, aud: AUD }, await t.login({ aud: AUD }))).status).toBe(503);
});
