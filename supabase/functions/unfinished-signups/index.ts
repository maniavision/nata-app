/**
 * unfinished-signups — reads the sign-in codes Bird delivered and hands them
 * to the database, which keeps the ones sent to people without an account
 * (20240205_unfinished_signups.sql, the staff "Unfinished sign-ups" tab).
 *
 * Called daily by the database (pg_net) with the payment-jobs secret in the
 * x-job-secret header (PAYMENT_JOBS_SECRET) and { days }, 1 to 30.
 *
 * Secret: BIRD_READ_KEY, a Bird API key that can only read SMS.
 *
 * Responds 200 with { codes }, how many it read. Errors, also shown to staff:
 * 503 no_key, 502 bird_<status> or bird_unreachable. Others: 401, 500 db_error.
 */

import { createClient } from "jsr:@supabase/supabase-js@2";

const BIRD_API_URL = "https://us1.platform.bird.com/v1/sms/messages";
const MAX_PAGES = 200;

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
).schema("nata");

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Code = { phone: string; sent_at: string };

/** Every sign-in code delivered since [since], or the error to show. */
async function deliveredCodes(key: string, since: Date): Promise<Code[] | string> {
  const codes: Code[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(BIRD_API_URL);
    url.search = new URLSearchParams({
      limit: "100",
      direction: "outbound",
      category: "authentication",
      status: "delivered",
      created_after: since.toISOString(),
      ...(cursor ? { starting_after: cursor } : {}),
    }).toString();
    let body;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        console.error("[unfinished-signups] bird", res.status);
        return `bird_${res.status}`;
      }
      body = await res.json();
    } catch (e) {
      console.error("[unfinished-signups] bird", (e as Error).name);
      return "bird_unreachable";
    }
    for (const m of body.data ?? []) codes.push({ phone: m.to, sent_at: m.created_at });
    cursor = body.next_cursor ?? null;
    if (!cursor) return codes;
  }
  return "bird_too_many";
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("PAYMENT_JOBS_SECRET")?.trim();
  if (!secret || req.headers.get("x-job-secret") !== secret) {
    return json({ error: "unauthorized" }, 401);
  }
  const asked = Number((await req.json().catch(() => ({})))?.days);
  const days = Math.min(Math.max(Math.trunc(asked) || 3, 1), 30);

  const key = Deno.env.get("BIRD_READ_KEY")?.trim();
  const result = key
    ? await deliveredCodes(key, new Date(Date.now() - days * 86400000))
    : "no_key";
  const failed = typeof result === "string";
  const { error } = await db.rpc("save_signup_codes", {
    p_codes: failed ? [] : result,
    p_error: failed ? result : null,
  });
  if (error) {
    console.error("[unfinished-signups] save", error);
    return json({ error: "db_error" }, 500);
  }
  if (failed) return json({ error: result }, result === "no_key" ? 503 : 502);
  return json({ codes: result.length });
});
