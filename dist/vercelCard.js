import { createRemoteJWKSet, errors, jwtVerify } from "jose";
// jose caches the keys inside a set, so a set made for each request would fetch them each time.
const published = new Map();
function publishedKeys(issuer) {
    const keys = published.get(issuer) ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks`));
    published.set(issuer, keys);
    return keys;
}
function reasonOf(error) {
    if (error instanceof errors.JWTExpired)
        return "expired";
    if (error instanceof errors.JWTClaimValidationFailed) {
        return error.claim === "aud" ? "wrong-audience" : error.claim === "iss" ? "wrong-issuer" : "bad-claim";
    }
    if (error instanceof errors.JWSSignatureVerificationFailed)
        return "bad-signature";
    if (error instanceof errors.JWKSNoMatchingKey)
        return "unknown-key";
    if (error instanceof errors.JWSInvalid || error instanceof errors.JWTInvalid || error instanceof errors.JOSEAlgNotAllowed)
        return "malformed";
    return "keys-unavailable";
}
export async function checkVercelCard(card, { team, keys }) {
    const issuer = `https://oidc.vercel.com/${team}`;
    try {
        const { payload } = await jwtVerify(card, keys ?? publishedKeys(issuer), {
            issuer,
            audience: `https://vercel.com/${team}`,
            algorithms: ["RS256"],
            requiredClaims: ["exp", "sub"],
        });
        return { subject: payload.sub };
    }
    catch (error) {
        return { reason: reasonOf(error) };
    }
}
