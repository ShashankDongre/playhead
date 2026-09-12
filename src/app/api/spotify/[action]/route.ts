import { NextRequest, NextResponse } from "next/server";
import { pilot } from "@/lib/spotify/server";
import { allowedRequest, configured, ORIGIN } from "@/lib/spotify/pilot";
import { validOffset } from "@/lib/spotify/collection";
import { neutral } from "@/lib/spotify/presence";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/api/spotify",
  secure: false,
  maxAge: 3600,
};
const reply = (state: Parameters<typeof neutral>[0], status = 200) =>
  NextResponse.json(neutral(state, Date.now()), { status, headers });
const redirect = (failed = false) =>
  NextResponse.redirect(`${ORIGIN}/live${failed ? "?connection=failed" : ""}`, {
    status: 303,
    headers,
  });
type Context = { params: Promise<{ action: string }> };
export async function GET(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (!allowedRequest(request, action === "callback")) return reply("restricted", 403);
  if (!configured(process.env)) return reply("unconfigured", 503);
  if (action === "now")
    return NextResponse.json(
      await pilot.presence(request.cookies.get("ph_session")?.value ?? ""),
      { headers },
    );
  if (action === "recent" || action === "vault") {
    const values = request.nextUrl.searchParams.getAll("offset");
    const offset = validOffset(values[0] ?? "0");
    if (values.length > 1 || offset === null || (action === "recent" && offset !== 0))
      return reply("error", 400);
    return NextResponse.json(
      await pilot.collection(
        request.cookies.get("ph_session")?.value ?? "",
        action,
        offset,
      ),
      { headers },
    );
  }
  if (action !== "callback") return reply("error", 404);
  const tx = request.cookies.get("ph_oauth")?.value ?? "";
  const query = request.nextUrl.searchParams;
  const valid =
    !query.has("error") &&
    query.getAll("state").length === 1 &&
    query.getAll("code").length === 1;
  const sid = valid
    ? await pilot.complete(
        tx,
        query.get("state")!,
        query.get("code")!,
        process.env.SPOTIFY_CLIENT_ID!,
      )
    : null;
  pilot.cancelTransaction(tx);
  const response = redirect(!sid);
  response.cookies.set("ph_oauth", "", { ...options, maxAge: 0 });
  if (sid) {
    pilot.disconnect(request.cookies.get("ph_session")?.value ?? "");
    response.cookies.set("ph_session", sid, options);
  }
  return response;
}
export async function POST(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (!allowedRequest(request)) return reply("restricted", 403);
  const sid = request.cookies.get("ph_session")?.value ?? "";
  const tx = request.cookies.get("ph_oauth")?.value ?? "";
  if (action === "disconnect") {
    pilot.disconnect(sid);
    pilot.cancelTransaction(tx);
    const response = reply("disconnected");
    for (const name of ["ph_session", "ph_oauth"])
      response.cookies.set(name, "", { ...options, maxAge: 0 });
    return response;
  }
  if (!configured(process.env)) return reply("unconfigured", 503);
  if (action === "connect") {
    try {
      const form = request.headers
        .get("content-type")
        ?.includes("application/x-www-form-urlencoded")
        ? await request.formData()
        : new FormData();
      const next = pilot.begin(
        process.env.SPOTIFY_CLIENT_ID!,
        tx,
        form.get("collection") === "1",
      );
      pilot.disconnect(sid);
      const response = NextResponse.redirect(next.url, { status: 303, headers });
      response.cookies.set("ph_oauth", next.id, { ...options, maxAge: 600 });
      response.cookies.set("ph_session", "", { ...options, maxAge: 0 });
      return response;
    } catch {
      return reply("error", 429);
    }
  }
  if (action === "quiet" || action === "resume")
    return NextResponse.json(pilot.setQuiet(sid, action === "quiet"), { headers });
  return reply("error", 404);
}
