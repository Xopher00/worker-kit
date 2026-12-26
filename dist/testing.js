import { exportJWK, generateKeyPair, SignJWT } from "jose";
/** Real identity cards exist only on Cloudflare. */
export const fakeCard = (token = "card") => ({ getToken: async () => token });
/** Use a new `name` in each test: `accessLogin` keeps the signing keys of a team. */
export async function accessTeam(name) {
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
