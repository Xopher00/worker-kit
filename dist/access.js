const TEXT = { 401: "Unauthorized", 403: "Forbidden", 503: "Service Unavailable" };
const plain = (status) => new Response(TEXT[status], { status });
/** What Access says about this request. Cloudflare sets it, so no header can forge it. */
function accessOf(c) {
    try {
        return c.executionCtx.access;
    }
    catch {
        // Hono throws when a request came without an execution context.
        return undefined;
    }
}
export function accessLogin(settings, { refuse = plain } = {}) {
    return async (c, next) => {
        const wanted = settings(c);
        const audiences = [wanted.aud].flat().filter(Boolean);
        const onePerson = "email" in wanted;
        if (!audiences.length || (onePerson && !wanted.email)) {
            console.error("access login is not configured");
            return refuse(503);
        }
        const access = accessOf(c);
        if (!access || !audiences.includes(access.aud))
            return refuse(401);
        if (onePerson) {
            try {
                const who = await access.getIdentity();
                if (who?.email?.toLowerCase() !== wanted.email?.toLowerCase())
                    return refuse(403);
            }
            catch (error) {
                console.error("access identity could not be read", error);
                return refuse(503);
            }
        }
        c.set("access", access);
        await next();
    };
}
