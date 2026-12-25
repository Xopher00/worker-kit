import { cloudflareAccess } from "@hono/cloudflare-access";
import type { Context, MiddlewareHandler } from "hono";

export interface AccessSettings {
  team: string | undefined;
  aud: string | string[] | undefined;
  email?: string;
}

const SUFFIX = ".cloudflareaccess.com";

// Kept between requests, because each one holds the team's signing keys in memory.
const checks = new Map<string, MiddlewareHandler>();

function checkFor(team: string, aud: string[]): MiddlewareHandler {
  const id = JSON.stringify([team, aud]);
  let check = checks.get(id);
  if (!check) {
    check = cloudflareAccess(team, aud);
    checks.set(id, check);
  }
  return check;
}

const refuse = (status: number, text: string) => new Response(text, { status });

export function accessLogin(settings: (c: Context) => AccessSettings): MiddlewareHandler {
  return async (c, next) => {
    const { team, aud, email } = settings(c);
    const audiences = (Array.isArray(aud) ? aud : [aud]).filter((one): one is string => Boolean(one));
    // Must fail closed: without an audience the library would accept a login for any application of the team.
    if (!team?.endsWith(SUFFIX) || !audiences.length || email === "") {
      console.error("access login is not configured");
      return refuse(503, "Service Unavailable");
    }
    let admitted = false;
    let wrongPerson = false;
    try {
      const answer = await checkFor(team.slice(0, -SUFFIX.length), audiences)(c, async () => {
        const who = c.get("accessPayload").email;
        wrongPerson = email !== undefined && who?.toLowerCase() !== email.toLowerCase();
        if (wrongPerson) return;
        admitted = true;
        await next();
      });
      return wrongPerson ? refuse(403, "Forbidden") : answer;
    } catch (error) {
      if (admitted) throw error;
      console.error("access login could not be checked", error);
      return refuse(503, "Service Unavailable");
    }
  };
}
