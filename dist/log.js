/** One JSON line, which Workers Logs indexes by field. Errors are shortened to their message. */
export function log(event, fields = {}) {
    const shown = Object.entries(fields).map(([name, value]) => [name, value instanceof Error ? value.message.slice(0, 300) : value]);
    console.log(JSON.stringify({ event, ...Object.fromEntries(shown) }));
}
