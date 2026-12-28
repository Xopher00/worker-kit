import { createExecutionContext } from "cloudflare:test";
import { Hono } from "hono";
import { expect, it } from "vitest";
import { type AccessOptions, type AccessSettings, accessLogin } from "../src/index.js";
import { accessContext } from "../src/testing.js";

const AUD = "aud-1";
const OWNER = "owner@example.com";

async function ask(settings: AccessSettings, context?: ExecutionContext, options?: AccessOptions) {
  const app = new Hono();
  app.use("*", accessLogin(() => settings, options));
  app.get("/", (c) => c.text(c.get("access").aud));
  const answer = await app.request("https://x.example/", { headers: { "cf-access-jwt-assertion": "forged" } }, {}, context);
  return [answer.status, await answer.text()];
}

it("admits what Access admitted, for any of the audiences", async () => {
  expect(await ask({ aud: AUD }, accessContext(AUD, OWNER))).toEqual([200, AUD]);
  expect(await ask({ aud: ["other", AUD] }, accessContext(AUD))).toEqual([200, AUD]);
  expect((await ask({ aud: AUD }, accessContext(AUD, OWNER, createExecutionContext())))[0]).toBe(200);
});

it("refuses a request Access did not admit for this application, whatever its headers say", async () => {
  for (const context of [undefined, createExecutionContext(), accessContext("aud-2", OWNER)]) {
    expect((await ask({ aud: AUD }, context))[0]).toBe(401);
  }
});

it("admits only the person named", async () => {
  const settings = { aud: AUD, email: OWNER };
  expect((await ask(settings, accessContext(AUD, "Owner@Example.com")))[0]).toBe(200);
  expect((await ask(settings, accessContext(AUD, "guest@example.com")))[0]).toBe(403);
  expect((await ask(settings, accessContext(AUD)))[0]).toBe(403);
});

it("refuses everyone when a setting is missing", async () => {
  for (const settings of [{ aud: undefined }, { aud: [] }, { aud: AUD, email: "" }, { aud: AUD, email: undefined }]) {
    expect((await ask(settings, accessContext(AUD, OWNER)))[0]).toBe(503);
  }
});

it("needs the identity only when a person is named, and then refuses without it, in the way it is told to", async () => {
  const broken = Object.assign(createExecutionContext(), {});
  Object.defineProperty(broken, "access", { value: { aud: AUD, getIdentity: () => Promise.reject(new Error("offline")) } });
  const refuse = (status: number) => new Response(`no ${status}`, { status: 404 });
  expect(await ask({ aud: AUD }, broken, { refuse })).toEqual([200, AUD]);
  expect(await ask({ aud: AUD, email: OWNER }, broken, { refuse })).toEqual([404, "no 503"]);
});
