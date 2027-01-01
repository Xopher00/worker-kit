import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface VercelCardOptions {
  /** The team's slug at Vercel. */
  team: string;
  /** In place of the team's published keys, for tests. */
  keys?: JWTVerifyGetKey;
}

export type VercelCardRefusal =
  | "expired"
  | "wrong-audience"
  | "wrong-issuer"
  | "bad-claim"
  | "bad-signature"
  | "unknown-key"
  | "keys-unavailable"
  | "malformed";

/** A subject is only genuine. Whether it is trusted is the caller's decision. */
export type VercelCardResult = { subject: string; reason?: undefined } | { reason: VercelCardRefusal; subject?: undefined };

// jose caches the keys inside a set, so a set made for each request would fetch them each time.
const published = new Map<string, JWTVerifyGetKey>();

function publishedKeys(issuer: string): JWTVerifyGetKey {
  const keys = published.get(issuer) ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks`));
  published.set(issuer, keys);
  return keys;
}

function reasonOf(error: unknown): VercelCardRefusal {
  if (error instanceof errors.JWTExpired) return "expired";
  if (error instanceof errors.JWTClaimValidationFailed) {
    return error.claim === "aud" ? "wrong-audience" : error.claim === "iss" ? "wrong-issuer" : "bad-claim";
  }
  if (error instanceof errors.JWSSignatureVerificationFailed) return "bad-signature";
  if (error instanceof errors.JWKSNoMatchingKey) return "unknown-key";
  if (error instanceof errors.JWSInvalid || error instanceof errors.JWTInvalid || error instanceof errors.JOSEAlgNotAllowed) return "malformed";
  return "keys-unavailable";
}

export async function checkVercelCard(card: string, { team, keys }: VercelCardOptions): Promise<VercelCardResult> {
  const issuer = `https://oidc.vercel.com/${team}`;
  try {
    const { payload } = await jwtVerify(card, keys ?? publishedKeys(issuer), {
      issuer,
      audience: `https://vercel.com/${team}`,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
    return { subject: payload.sub! };
  } catch (error) {
    return { reason: reasonOf(error) };
  }
}
