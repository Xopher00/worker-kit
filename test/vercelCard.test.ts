import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { checkVercelCard } from "../src/index.js";

const TEAM = "example-team";
const SUBJECT = `owner:${TEAM}:project:example:environment:production`;
const pair = await generateKeyPair("RS256");
const published = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: "key-1", alg: "RS256" }] };
const keys = createLocalJWKSet(published);

afterEach(() => vi.restoreAllMocks());

const now = () => Math.floor(Date.now() / 1000);
const card = (claims: Record<string, unknown> = {}, { key = pair.privateKey, kid = "key-1" } = {}) =>
  new SignJWT({ iss: `https://oidc.vercel.com/${TEAM}`, aud: `https://vercel.com/${TEAM}`, sub: SUBJECT, exp: now() + 300, ...claims })
    .setProtectedHeader({ alg: "RS256", kid })
    .sign(key);

it("names the subject of a genuine card", async () => {
  expect(await checkVercelCard(await card(), { team: TEAM, keys })).toEqual({ subject: SUBJECT });
});

it.each<[string, () => Promise<string>]>([
  ["expired", () => card({ exp: now() - 60 })],
  ["bad-claim", () => card({ exp: undefined })],
  ["bad-claim", () => card({ sub: undefined })],
  ["wrong-audience", () => card({ aud: "https://vercel.com/other" })],
  ["wrong-issuer", () => card({ iss: "https://oidc.vercel.com/other" })],
  ["bad-signature", async () => card({}, { key: (await generateKeyPair("RS256")).privateKey })],
  ["unknown-key", () => card({}, { kid: "key-2" })],
  ["malformed", async () => "not-a-card"],
])("refuses a card: %s", async (reason, made) => {
  expect(await checkVercelCard(await made(), { team: TEAM, keys })).toEqual({ reason });
});

it("takes the team's published keys once, and refuses while they cannot be had", async () => {
  const fetched: string[] = [];
  let answer = () => new Response("down", { status: 500 });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    fetched.push(String(input));
    return answer();
  });
  expect(await checkVercelCard(await card(), { team: TEAM })).toEqual({ reason: "keys-unavailable" });
  answer = () => {
    throw new TypeError("unreachable");
  };
  expect(await checkVercelCard(await card(), { team: TEAM })).toEqual({ reason: "keys-unavailable" });
  answer = () => Response.json(published);
  fetched.length = 0;
  for (let i = 0; i < 2; i += 1) expect(await checkVercelCard(await card(), { team: TEAM })).toEqual({ subject: SUBJECT });
  expect(fetched).toEqual([`https://oidc.vercel.com/${TEAM}/.well-known/jwks`]);
});
