const digest = (text) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
/** Compares two secrets in a time that does not tell how much of a guess matched. An unset secret matches nothing. */
export async function sameSecret(given, expected) {
    if (!given || !expected)
        return false;
    const [a, b] = await Promise.all([digest(given), digest(expected)]);
    return crypto.subtle.timingSafeEqual(a, b);
}
export function sharedSecret({ header, value, refuse }) {
    return async (c, next) => {
        if (!(await sameSecret(c.req.raw.headers.get(header), value(c)))) {
            return refuse?.() ?? new Response("Unauthorized", { status: 401 });
        }
        await next();
    };
}
