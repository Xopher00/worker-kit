import { html } from "hono/html";
export type Markup = ReturnType<typeof html>;
export interface PageOptions {
    status?: number;
    /** Not escaped, so never made from data. */
    style?: string;
}
export declare function page(title: string, body: Markup | string, { status, style }?: PageOptions): Promise<Response>;
export declare const button: (action: string, label: string, fields?: Record<string, string>) => Markup;
