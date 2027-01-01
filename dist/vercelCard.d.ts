import { type JWTVerifyGetKey } from "jose";
export interface VercelCardOptions {
    /** The team's slug at Vercel. */
    team: string;
    /** In place of the team's published keys, for tests. */
    keys?: JWTVerifyGetKey;
}
export type VercelCardRefusal = "expired" | "wrong-audience" | "wrong-issuer" | "bad-claim" | "bad-signature" | "unknown-key" | "keys-unavailable" | "malformed";
/** A subject is only genuine. Whether it is trusted is the caller's decision. */
export type VercelCardResult = {
    subject: string;
    reason?: undefined;
} | {
    reason: VercelCardRefusal;
    subject?: undefined;
};
export declare function checkVercelCard(card: string, { team, keys }: VercelCardOptions): Promise<VercelCardResult>;
