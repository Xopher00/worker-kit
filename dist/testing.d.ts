import type { CardBinding } from "./card.js";
/** Real identity cards exist only on Cloudflare. */
export declare const fakeCard: (token?: string) => CardBinding;
export interface LoginOptions {
    aud: string;
    email?: string;
    issuer?: string;
    /** Seconds from now; negative for a login that has expired. */
    expiresIn?: number;
}
export interface AccessTeam {
    domain: string;
    /** For the header `cf-access-jwt-assertion`. */
    login(options: LoginOptions): Promise<string>;
    /** Null for any request but the one for the team's signing keys. */
    certs(url: string): Response | null;
}
/** Use a new `name` in each test: `accessLogin` keeps the signing keys of a team. */
export declare function accessTeam(name: string): Promise<AccessTeam>;
