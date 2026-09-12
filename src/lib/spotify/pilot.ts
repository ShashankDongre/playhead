/** Server implementation. The route imports this only through server.ts. */
import { randomBytes, createHash } from "node:crypto";
import {
  neutral,
  projectPlayback,
  record,
  retryDelay,
  type LivePresence,
} from "./presence.ts";
import {
  emptyPage,
  projectCollection,
  type CollectionKind,
  type CollectionPage,
} from "./collection.ts";
export const ORIGIN = "http://127.0.0.1:3000";
export const REDIRECT = `${ORIGIN}/api/spotify/callback`;
export const SCOPE = "user-read-currently-playing";
export const COLLECTION_SCOPE = `${SCOPE} user-read-recently-played user-library-read`;
const sameScopes = (actual: unknown, expected: string) =>
  typeof actual === "string" &&
  [...new Set(actual.split(/\s+/).filter(Boolean))].sort().join(" ") ===
    expected.split(" ").sort().join(" ");
const random = () => randomBytes(32).toString("base64url");
export const challenge = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");
export function allowedRequest(request: Request, callback = false) {
  // NextRequest canonicalizes loopback URLs to localhost internally. The raw
  // Host and browser Origin must still be the exact registered 127.0.0.1 origin.
  if (
    request.headers.get("host") !== "127.0.0.1:3000" ||
    ![ORIGIN, "http://localhost:3000"].includes(new URL(request.url).origin)
  )
    return false;
  if (request.method === "POST") return request.headers.get("origin") === ORIGIN;
  return (
    callback ||
    ((!request.headers.has("origin") || request.headers.get("origin") === ORIGIN) &&
      !["cross-site", "same-site"].includes(request.headers.get("sec-fetch-site") ?? ""))
  );
}
export function configured(env: Record<string, string | undefined>) {
  return (
    env.PLAYHEAD_LOCAL_SPOTIFY === "1" &&
    /^[a-fA-F0-9]{32}$/.test(env.SPOTIFY_CLIENT_ID ?? "")
  );
}
type Transaction = {
  scope: string;
  state: string;
  verifier: string;
  expires: number;
  timer: ReturnType<typeof setTimeout>;
  abort: AbortController;
};
type Session = {
  collectionAllowed: boolean;
  pages: Partial<
    Record<CollectionKind, { offset: number; page: CollectionPage; until: number }>
  >;
  collectionNext: number;
  collectionFlight?: {
    key: string;
    task: Promise<CollectionPage>;
    abort: AbortController;
  };
  token: string;
  expires: number;
  quiet: boolean;
  generation: number;
  cache: LivePresence | null;
  next: number;
  flight?: Promise<LivePresence>;
  abort?: AbortController;
  timer: ReturnType<typeof setTimeout>;
};
export class LocalPilot {
  private transactions = new Map<string, Transaction>();
  private sessions = new Map<string, Session>();
  private quotaUntil = 0;
  private starts: number[] = [];
  private reserve(now: number) {
    this.starts = this.starts.filter((at) => at > now - 60000);
    if (this.starts.length >= 20) return this.starts[0] + 60000 - now;
    this.starts.push(now);
    return 0;
  }
  private fetcher: typeof fetch;
  private now: () => number;
  constructor(fetcher: typeof fetch = fetch, now: () => number = Date.now) {
    this.fetcher = fetcher;
    this.now = now;
  }
  private timer(fn: () => void, delay: number) {
    const timer = setTimeout(fn, delay);
    timer.unref();
    return timer;
  }
  cancelTransaction(id: string) {
    const tx = this.transactions.get(id);
    if (tx) {
      tx.abort.abort();
      clearTimeout(tx.timer);
      this.transactions.delete(id);
    }
  }
  begin(clientId: string, previous = "", collection = false) {
    this.cancelTransaction(previous);
    if (this.transactions.size >= 20) throw new Error("Connection busy");
    const id = random(),
      state = random(),
      verifier = random();
    const scope = collection ? COLLECTION_SCOPE : SCOPE;
    this.transactions.set(id, {
      scope,
      state,
      verifier,
      expires: this.now() + 600_000,
      abort: new AbortController(),
      timer: this.timer(() => this.cancelTransaction(id), 600_000),
    });
    const url = new URL("https://accounts.spotify.com/authorize");
    url.search = new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      redirect_uri: REDIRECT,
      scope,
      state,
      code_challenge_method: "S256",
      code_challenge: challenge(verifier),
    }).toString();
    return { id, url: url.href };
  }
  async complete(
    id: string,
    state: string,
    code: string,
    clientId: string,
  ): Promise<string | null> {
    const tx = this.transactions.get(id);
    if (
      !tx ||
      tx.state !== state ||
      tx.expires <= this.now() ||
      !code ||
      code.length > 4096
    ) {
      this.cancelTransaction(id);
      return null;
    }
    // Consume state before awaiting; keep abort/timer alive until exchange finishes.
    tx.state = "";
    try {
      const response = await this.fetcher("https://accounts.spotify.com/api/token", {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT,
          client_id: clientId,
          code_verifier: tx.verifier,
        }),
        signal: AbortSignal.any([tx.abort.signal, AbortSignal.timeout(10_000)]),
      });
      if (!response.ok) return null;
      const payload = record(await response.json());
      if (
        tx.abort.signal.aborted ||
        this.transactions.get(id) !== tx ||
        tx.expires <= this.now() ||
        typeof payload.access_token !== "string" ||
        !payload.access_token ||
        payload.access_token.length > 8192 ||
        payload.token_type !== "Bearer" ||
        !sameScopes(payload.scope, tx.scope) ||
        typeof payload.expires_in !== "number" ||
        !Number.isFinite(payload.expires_in) ||
        payload.expires_in <= 0 ||
        this.sessions.size >= 5
      )
        return null;
      const sid = random(),
        duration = Math.min(payload.expires_in * 1000, 3_600_000);
      this.sessions.set(sid, {
        collectionAllowed: tx.scope === COLLECTION_SCOPE,
        pages: {},
        collectionNext: 0,
        token: payload.access_token,
        expires: this.now() + duration,
        quiet: false,
        generation: 0,
        cache: null,
        next: 0,
        timer: this.timer(() => this.disconnect(sid), duration),
      });
      return sid;
    } catch {
      return null;
    } finally {
      this.cancelTransaction(id);
    }
  }
  private session(id: string) {
    const session = this.sessions.get(id);
    if (session && session.expires <= this.now()) {
      this.disconnect(id);
      return undefined;
    }
    return session;
  }
  disconnect(id: string) {
    const session = this.sessions.get(id);
    if (!session) return;
    session.generation++;
    session.collectionFlight?.abort.abort();
    session.collectionFlight = undefined;
    session.pages = {};
    session.abort?.abort();
    session.token = "";
    session.cache = null;
    clearTimeout(session.timer);
    this.sessions.delete(id);
  }
  setQuiet(id: string, quiet: boolean) {
    const session = this.session(id);
    if (!session) return neutral("disconnected", this.now());
    session.generation++;
    session.collectionFlight?.abort.abort();
    session.collectionFlight = undefined;
    session.pages = {};
    session.abort?.abort();
    session.flight = undefined;
    session.cache = null;
    session.quiet = quiet;
    // Preserve the upstream minimum interval, even through rapid mode changes.
    return neutral(
      quiet ? "quiet" : "empty",
      this.now(),
      Math.max(1000, session.next - this.now()),
    );
  }
  async collection(
    id: string,
    kind: CollectionKind,
    offset = 0,
  ): Promise<CollectionPage> {
    const session = this.session(id),
      now = this.now();
    if (!session) return emptyPage("disconnected", now);
    if (session.quiet) return emptyPage("quiet", now);
    if (!session.collectionAllowed) return emptyPage("scope-required", now);
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset > 1000000 ||
      offset % 50 ||
      (kind === "recent" && offset !== 0)
    )
      return emptyPage("error", now);
    if (this.quotaUntil > now)
      return emptyPage("rate-limited", now, this.quotaUntil - now);
    const cached = session.pages[kind];
    if (cached && cached.offset === offset && cached.until > now)
      return { ...cached.page, retryAfterMs: cached.until - now };
    const key = `${kind}:${offset}`;
    if (session.collectionFlight)
      return session.collectionFlight.key === key
        ? session.collectionFlight.task
        : emptyPage("waiting", now, 3000);
    if (session.collectionNext > now)
      return emptyPage("waiting", now, session.collectionNext - now);
    const budgetDelay = this.reserve(now);
    if (budgetDelay) return emptyPage("rate-limited", now, budgetDelay);
    const generation = session.generation,
      abort = new AbortController();
    session.collectionNext = now + 3000;
    const task = (async () => {
      let result: CollectionPage;
      try {
        const path =
          kind === "recent"
            ? "me/player/recently-played?limit=50"
            : `me/tracks?limit=50&offset=${offset}`;
        const response = await this.fetcher(`https://api.spotify.com/v1/${path}`, {
          cache: "no-store",
          redirect: "error",
          headers: { Authorization: `Bearer ${session.token}` },
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
        });
        if (response.status === 401) {
          this.disconnect(id);
          return emptyPage("disconnected", this.now());
        }
        if (response.status === 429) {
          const delay = retryDelay(response.headers.get("retry-after"), this.now());
          this.quotaUntil = Math.max(this.quotaUntil, this.now() + delay);
          result = emptyPage("rate-limited", now, delay);
        } else if (response.status === 403) result = emptyPage("restricted", now, 60000);
        else if (!response.ok) result = emptyPage("error", now);
        else result = projectCollection(await response.json(), kind, offset, now);
      } catch {
        result = emptyPage("error", now);
      }
      if (this.session(id) !== session) return emptyPage("disconnected", this.now());
      if (session.generation !== generation)
        return emptyPage(session.quiet ? "quiet" : "waiting", this.now());
      session.pages[kind] = {
        offset,
        page: result,
        until: this.now() + result.retryAfterMs,
      };
      return result;
    })();
    session.collectionFlight = { key, task, abort };
    try {
      return await task;
    } finally {
      if (session.collectionFlight?.task === task) session.collectionFlight = undefined;
    }
  }
  async presence(id: string): Promise<LivePresence> {
    const session = this.session(id),
      now = this.now();
    if (!session) return neutral("disconnected", now);
    if (session.quiet) return neutral("quiet", now, 60_000);
    if (this.quotaUntil > now) return neutral("rate-limited", now, this.quotaUntil - now);
    if (session.flight) return session.flight;
    if (session.next > now)
      return session.cache
        ? { ...session.cache, retryAfterMs: session.next - now }
        : neutral("empty", now, session.next - now);
    const budgetDelay = this.reserve(now);
    if (budgetDelay) return neutral("rate-limited", now, budgetDelay);
    const generation = session.generation,
      abort = new AbortController();
    session.abort = abort;
    session.next = now + 15_000;
    const task = (async () => {
      let result: LivePresence;
      try {
        const response = await this.fetcher(
          "https://api.spotify.com/v1/me/player/currently-playing",
          {
            cache: "no-store",
            redirect: "error",
            headers: { Authorization: `Bearer ${session.token}` },
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10_000)]),
          },
        );
        if (response.status === 401) {
          this.disconnect(id);
          return neutral("disconnected", this.now());
        }
        if (response.status === 429) {
          const delay = retryDelay(response.headers.get("retry-after"), this.now());
          this.quotaUntil = Math.max(this.quotaUntil, this.now() + delay);
          result = neutral("rate-limited", now, delay);
        } else if (response.status === 403) result = neutral("restricted", now, 60_000);
        else if (response.status === 204) result = neutral("empty", now, 60_000);
        else if (!response.ok) result = neutral("error", now);
        else result = projectPlayback(await response.json(), now);
      } catch {
        result = neutral("error", now);
      }
      if (this.session(id) !== session) return neutral("disconnected", this.now());
      if (session.generation !== generation)
        return neutral(session.quiet ? "quiet" : "empty", this.now());
      session.cache = result;
      session.next = Math.max(session.next, this.now() + result.retryAfterMs);
      return result;
    })();
    session.flight = task;
    try {
      return await task;
    } finally {
      if (session.flight === task) session.flight = undefined;
    }
  }
}
