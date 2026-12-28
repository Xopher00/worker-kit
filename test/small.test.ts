import { Hono } from "hono";
import { html } from "hono/html";
import { expect, it } from "vitest";
import { blockPaths, button, page, sameSecret } from "../src/index.js";

const BLOCKED = ["/admin", "/api/accounts/register"];

it("blocks a path however it is spelled", async () => {
  const app = new Hono().use("*", blockPaths(BLOCKED)).get("*", (c) => c.text("in"));
  const status = async (path: string) => (await app.request(`https://x.example${path}`)).status;
  for (const path of [
    "/admin", "/admin/", "/ADMIN", "//admin", "/./admin", "/x/../admin", "/x/%2e%2e/admin", "/admin/users", "/%61dmin", "/x\\..\\admin",
    "/x%2fadmin", "/x%5cadmin", "/%", "/api//accounts/register",
  ]) expect(await status(path), path).toBe(404);
  for (const path of ["/", "/administrator", "/api/accounts", "/x/admin"]) expect(await status(path), path).toBe(200);
});

it("matches only the right secret, and nothing when none is set", async () => {
  expect(await sameSecret("a", "a")).toBe(true);
  for (const [given, expected] of [["a", "b"], ["a", "aa"], ["", ""], [null, undefined], ["a", undefined]] as const) {
    expect(await sameSecret(given, expected)).toBe(false);
  }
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
