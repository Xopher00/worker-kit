/** The path as a lenient server might read it: decoded once, backslashes as slashes, "." and ".." applied. */
function cleanPath(pathname) {
    const segments = [];
    for (const segment of decodeURIComponent(pathname).replaceAll("\\", "/").split("/")) {
        if (segment === "..")
            segments.pop();
        else if (segment !== "" && segment !== ".")
            segments.push(segment);
    }
    return `/${segments.join("/")}`.toLowerCase();
}
/** Whether a path is one of `blocked` or below it, however it is spelled. A path with an encoded separator always is. */
export function isBlockedPath(pathname, blocked) {
    if (/%2f|%5c/i.test(pathname))
        return true;
    let path;
    try {
        path = cleanPath(pathname);
    }
    catch {
        return true;
    }
    return blocked.some((one) => path === one || path.startsWith(`${one}/`));
}
/** Answers 404 for the paths of `blocked`, given in lower case, and everything below them. */
export function blockPaths(blocked) {
    return async (c, next) => {
        if (isBlockedPath(new URL(c.req.url).pathname, blocked))
            return new Response("Not Found", { status: 404 });
        await next();
    };
}
