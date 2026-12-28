import { Hono } from "hono";
import { afterEach, expect, it, vi } from "vitest";
import { CARD_HEADER, forward, type ForwardOptions, identityCard } from "../src/index.js";
import { fakeCard } from "../src/testing.js";

const ORIGIN = "https://origin.example";

afterEach(() => vi.restoreAllMocks());

async function pass(request: Request, options: Partial<ForwardOptions> = {}, upstream = () => new Response("ok")) {
  const calls: { url: URL; headers: Headers; body: string | null }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    calls.push({ url: input as URL, headers: init?.headers as Headers, body: init?.body ? await new Response(init.body).text() : null });
    return upstream();
  });
  const response = await forward(request, { origin: ORIGIN, ...options });
  return { response, calls };
}

const get = (path: string, headers: Record<string, string> = {}) => new Request(`https://public.example${path}`, { headers });

it("never lets the path change the host", async () => {
  for (const path of ["//evil.example/x", "///evil.example/x", "/\\evil.example/x"]) {
    const { calls } = await pass(get(path));
    expect(calls[0].url.host, path).toBe("origin.example");
  }
});

it("passes path, query, body and ordinary headers", async () => {
  const { calls } = await pass(new Request("https://public.example/a?b=1", { method: "POST", body: "hello", headers: { accept: "text/x" } }));
  expect(calls[0].url.href).toBe(`${ORIGIN}/a?b=1`);
  expect(calls[0].body).toBe("hello");
  expect(calls[0].headers.get("accept")).toBe("text/x");
});

it("drops what a client may not claim, and sets the card and the given headers", async () => {
  const forged = {
    [CARD_HEADER]: "forged", "x-vercel-protection-bypass": "forged", "x-vercel-set-bypass-cookie": "true", "x-forwarded-for": "1.2.3.4",
    "x-forwarded-host": "evil.example", forwarded: "for=1.2.3.4", "x-real-ip": "1.2.3.4", "x-client-ip": "1.2.3.4", "true-client-ip": "1.2.3.4",
    "cf-access-jwt-assertion": "login", "cf-access-client-secret": "s", "x-app-admin": "1",
  };
  const { calls } = await pass(get("/", forged), { card: "real", headers: { "x-client-ip": "9.9.9.9" }, dropHeaders: /^x-app-/ });
  const sent = calls[0].headers;
  expect(sent.get(CARD_HEADER)).toBe("real");
  expect(sent.get("x-client-ip")).toBe("9.9.9.9");
  for (const name of Object.keys(forged)) if (![CARD_HEADER, "x-client-ip"].includes(name)) expect(sent.has(name), name).toBe(false);
});

it("passes only the allowed headers when they are listed", async () => {
  const { calls } = await pass(get("/", { authorization: "a", accept: "b", "user-agent": "c", cookie: "d=1" }), { allowHeaders: ["Authorization"] });
  expect([...calls[0].headers.keys()]).toEqual(["authorization"]);
});

it("drops Cloudflare's cookies and keeps the app's", async () => {
  const { calls } = await pass(get("/", { cookie: "CF_Authorization=x; app=1; __cf_bm=y" }));
  expect(calls[0].headers.get("cookie")).toBe("app=1");
});

const answer = () =>
  new Response("ok", {
    headers: [["server", "Vercel"], ["x-vercel-id", "arn1"], ["content-type", "text/plain"], ["set-cookie", "_vercel_jwt=a"], ["set-cookie", "app=1; Path=/"]],
  });

it("hides the origin in the answer", async () => {
  const { response } = await pass(get("/"), {}, answer);
  expect([...response.headers.keys()].filter((name) => name === "server" || name.startsWith("x-vercel-"))).toEqual([]);
  expect(response.headers.getSetCookie()).toEqual(["app=1; Path=/"]);
  expect(response.headers.get("content-type")).toBe("text/plain");
  expect((await pass(get("/"), { cookies: "none" }, answer)).response.headers.getSetCookie()).toEqual([]);
});

it("sends a redirect to the origin back to the public address, and leaves others", async () => {
  const to = async (location: string) =>
    (await pass(get("/a"), {}, () => new Response(null, { status: 302, headers: { location } }))).response.headers.get("location");
  expect(await to(`${ORIGIN}/b?c=1`)).toBe("https://public.example/b?c=1");
  expect(await to("/b")).toBe("https://public.example/b");
  expect(await to("https://elsewhere.example/b")).toBe("https://elsewhere.example/b");
});

it("returns a WebSocket's answer as the same object", async () => {
  const pair = new WebSocketPair();
  const upgraded = new Response(null, { status: 101, webSocket: pair[0] });
  const { response, calls } = await pass(get("/ws", { upgrade: "websocket" }), {}, () => upgraded);
  expect(response).toBe(upgraded);
  expect(calls[0].headers.get("upgrade")).toBe("websocket");
});

it("answers 502 for an origin out of reach and 503 for one not configured", async () => {
  const down = await pass(get("/"), {}, () => {
    throw new Error("down");
  });
  expect(down.response.status).toBe(502);
  const told = await pass(get("/"), { unreachable: () => new Response(null, { status: 503 }) }, () => {
    throw new Error("down");
  });
  expect(told.response.status).toBe(503);
  for (const origin of [undefined, "", "http://origin.example", "https://origin.example/path"]) {
    const { response, calls } = await pass(get("/"), { origin });
    expect([response.status, calls.length]).toEqual([503, 0]);
  }
});

it("refuses Vercel's bypass controls in the query, and sends nothing", async () => {
  for (const query of ["x-vercel-protection-bypass=x", "a=1&X-Vercel-Set-Bypass-Cookie=true", "x%2Dvercel-protection-bypass=x"]) {
    const { response, calls } = await pass(get(`/?${query}`));
    expect([response.status, calls.length], query).toEqual([400, 0]);
  }
});

it("goes no further without an identity card", async () => {
  const failing = { getToken: async () => Promise.reject(new Error("no card")) };
  for (const [binding, status] of [[fakeCard("c"), 200], [fakeCard(""), 503], [failing, 503], [undefined, 503]] as const) {
    const app = new Hono().use("*", identityCard(() => binding)).get("*", (c) => c.text(c.get("card")));
    expect((await app.request("https://x.example/")).status).toBe(status);
  }
});
