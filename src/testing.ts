import { exportJWK, generateKeyPair, SignJWT } from "jose";
import type { CardBinding } from "./card.js";

/** Real identity cards exist only on Cloudflare. */
export const fakeCard = (token = "card"): CardBinding => ({ getToken: async () => token });

export interface LoginOptions {
  aud: string;
  email?: string;
  issuer?: string;
  /** Seconds from now; negative for a login that has expired. */
  expiresIn?: number;
}

export interface AccessTeam {
  domain: string;
  /** For the header `cf-access-jwt-assertion`. */
  login(options: LoginOptions): Promise<string>;
  /** Null for any request but the one for the team's signing keys. */
  certs(url: string): Response | null;
}

/** Use a new `name` in each test: `accessLogin` keeps the signing keys of a team. */
export async function accessTeam(name: string): Promise<AccessTeam> {
  const domain = `${name}.cloudflareaccess.com`;
  const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
  const kid = `${name}-key`;
  const jwk = { ...(await exportJWK(publicKey)), kid, alg: "RS256", use: "sig" };
  return {
    domain,
    login({ aud, email, issuer = `https://${domain}`, expiresIn = 600 }) {
      const now = Math.floor(Date.now() / 1000);
      return new SignJWT(email === undefined ? {} : { email })
        .setProtectedHeader({ alg: "RS256", kid })
        .setIssuer(issuer)
        .setAudience([aud])
        .setIssuedAt(now)
        .setExpirationTime(now + expiresIn)
        .sign(privateKey);
    },
    certs: (url) => (url === `https://${domain}/cdn-cgi/access/certs` ? Response.json({ keys: [jwk] }) : null),
  };
}
