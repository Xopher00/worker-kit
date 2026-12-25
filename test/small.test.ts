import { Hono } from "hono";
import { html } from "hono/html";
import { expect, it } from "vitest";
import { blockPaths, button, isBlockedPath, page, sameSecret, sharedSecret } from "../src/index.js";

const BLOCKED = ["/admin", "/api/accounts/register"];

it("blocks a path however it is spelled", () => {
  for (const path of [
    "/admin", "/admin/", "/ADMIN", "//admin", "/./admin", "/x/../admin", "/admin/users", "/%61dmin", "/x\\..\\admin", "/x%2fadmin", "/x%5cadmin", "/%",
    "/api//accounts/register",
  ]) expect(isBlockedPath(path, BLOCKED), path).toBe(true);
  for (const path of ["/", "/administrator", "/api/accounts", "/x/admin"]) expect(isBlockedPath(path, BLOCKED), path).toBe(false);
});

it("answers 404 for a blocked path", async () => {
  const app = new Hono().use("*", blockPaths(BLOCKED)).get("*", (c) => c.text("in"));
  expect((await app.request("https://x.example//Admin")).status).toBe(404);
  expect((await app.request("https://x.example/fine")).status).toBe(200);
});

it("matches only the right secret, and nothing when none is set", async () => {
  expect(await sameSecret("a", "a")).toBe(true);
  for (const [given, expected] of [["a", "b"], ["a", "aa"], ["", ""], [null, undefined], ["a", undefined]] as const) {
    expect(await sameSecret(given, expected)).toBe(false);
  }
});

it("refuses a request without the shared secret, in the way it is told to", async () => {
  const ask = async (secret: string | undefined, sent: string, refuse?: () => Response) => {
    const app = new Hono().use("*", sharedSecret({ header: "authorization", value: () => secret && `Bearer ${secret}`, refuse })).get("*", (c) => c.text("in"));
    return (await app.request("https://x.example/", { headers: { authorization: sent } })).status;
  };
  expect(await ask("s", "Bearer s")).toBe(200);
  expect(await ask("s", "Bearer x")).toBe(401);
  expect(await ask(undefined, "Bearer undefined")).toBe(401);
  expect(await ask("s", "", () => new Response(null, { status: 404 }))).toBe(404);
});

it("escapes data in a page and is not cached", async () => {
  const evil = `"><script>alert(1)</script>`;
  const answer = await page(evil, html`<p>${evil}</p>${button("/go", evil, { id: evil })}`, { status: 404, style: "p{color:red}" });
  const text = await answer.text();
  expect(text).not.toContain("<script>");
  expect(text).toContain("p{color:red}");
  expect([answer.status, answer.headers.get("cache-control")]).toEqual([404, "no-store"]);
  expect(await (await page("t", evil)).text()).not.toContain("<script>");
});
