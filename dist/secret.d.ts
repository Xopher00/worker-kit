import type { Context, MiddlewareHandler } from "hono";
/** Compares two secrets in a time that does not tell how much of a guess matched. An unset secret matches nothing. */
export declare function sameSecret(given: string | null | undefined, expected: string | undefined): Promise<boolean>;
export interface SharedSecretOptions {
    header: string;
    /** The header's whole value, for example `Bearer ${c.env.TOKEN}`; undefined when the secret is not set. */
    value: (c: Context) => string | undefined;
    refuse?: () => Response;
}
export declare function sharedSecret({ header, value, refuse }: SharedSecretOptions): MiddlewareHandler;
