import { html, raw } from "hono/html";

export type Markup = ReturnType<typeof html>;

const STYLE = `
body{font:15px/1.5 system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1rem}
table{border-collapse:collapse}td,th{padding:.2rem .6rem;text-align:left}
form{display:inline}button{font:inherit}
.muted{color:#666}.ok{color:#1a7f37}.bad{color:#b42318}`;

export interface PageOptions {
  status?: number;
  /** Not escaped, so never made from data. */
  style?: string;
}

export async function page(title: string, body: Markup | string, { status = 200, style = "" }: PageOptions = {}): Promise<Response> {
  const whole = await html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>${raw(STYLE + style)}</style></head><body>${body}</body></html>`;
  return new Response(String(whole), {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export const button = (action: string, label: string, fields: Record<string, string> = {}): Markup =>
  html`<form method="post" action="${action}">${Object.entries(fields).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )}<button>${label}</button></form>`;
