"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { estimateProgress, type LivePresence } from "@/lib/spotify/presence";
import { clock } from "@/lib/demo/room";
const labels = {
  playing: "Listening now",
  paused: "Paused",
  empty: "A quiet moment",
  quiet: "Quiet mode",
  disconnected: "Bring your music into the room.",
  unconfigured: "Your first live session starts here.",
  restricted: "Spotify access is restricted",
  "rate-limited": "Giving Spotify a little breathing room",
  error: "Connection interrupted",
  unsupported: "Nothing to display right now",
};
export function LiveRoom() {
  const [snapshot, setSnapshot] = useState<LivePresence | null>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryAction, setRetryAction] = useState<
    "quiet" | "resume" | "disconnect" | null
  >(null);
  const [stale, setStale] = useState(false);
  const generation = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    setFailed(new URLSearchParams(location.search).get("connection") === "failed");
    if (location.search) history.replaceState(null, "", "/live");
    if (!("BroadcastChannel" in window)) return;
    const bus = new BroadcastChannel("playhead-private-presence");
    channel.current = bus;
    bus.onmessage = (event) => {
      generation.current++;
      setSnapshot(null);
      if (event.data === "invalidate") setRevision((n) => n + 1);
    };
    return () => {
      channel.current = null;
      bus.close();
    };
  }, []);
  useEffect(() => {
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    const current = generation.current;
    const poll = async () => {
      if (stopped || document.hidden || current !== generation.current) return;
      const requestController = new AbortController();
      controller = requestController;
      let delay = 30_000;
      try {
        const response = await fetch("/api/spotify/now", {
          cache: "no-store",
          signal: AbortSignal.any([
            requestController.signal,
            AbortSignal.timeout(15_000),
          ]),
        });
        const data: LivePresence = await response.json();
        if (stopped || current !== generation.current || requestController.signal.aborted)
          return;
        if (!(data.state in labels)) throw new Error("Unexpected state");
        setSnapshot(data);
        if (data.state === "disconnected" || data.state === "unconfigured") return;
        delay = Math.max(1000, data.retryAfterMs);
      } catch {
        if (stopped || current !== generation.current || requestController.signal.aborted)
          return;
        setSnapshot({
          state: "error",
          track: null,
          progressMs: null,
          observedAt: Date.now(),
          retryAfterMs: delay,
        });
      }
      timer = setTimeout(poll, Math.min(delay, 2_147_483_647));
    };
    const visibility = () => {
      clearTimeout(timer);
      controller?.abort();
      if (!document.hidden) void poll();
    };
    void poll();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [revision]);
  useEffect(() => {
    if (!snapshot?.track) {
      setStale(false);
      return;
    }
    const remaining = Math.max(
      0,
      (snapshot.state === "paused" ? 90_000 : 30_000) -
        (Date.now() - snapshot.observedAt),
    );
    setStale(remaining === 0);
    const timer = setTimeout(() => setStale(true), remaining);
    const check = () =>
      setStale(
        Date.now() - snapshot.observedAt >=
          (snapshot.state === "paused" ? 90_000 : 30_000),
      );
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [snapshot]);
  const control = async (action: "quiet" | "resume" | "disconnect") => {
    if (busy) return;
    generation.current++;
    setBusy(true);
    setSnapshot(null);
    channel.current?.postMessage("pending");
    setRetryAction(null);
    let confirmed = false;
    try {
      const response = await fetch(`/api/spotify/${action}`, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error("Control unavailable");
      setSnapshot(await response.json());
      setFailed(false);
      confirmed = true;
    } catch {
      setRetryAction(action);
    } finally {
      setBusy(false);
      channel.current?.postMessage(confirmed ? "invalidate" : "blocked");
      if (confirmed) setRevision((n) => n + 1);
    }
  };
  const track = !stale ? snapshot?.track : null;
  const connected =
    snapshot && !["disconnected", "unconfigured"].includes(snapshot.state);
  return (
    <div className="live-room">
      <header className="live-header">
        <a className="wordmark" href="/">
          ◒ PLAYHEAD
        </a>
        <span className="private-badge">PRIVATE SESSION</span>
        <a className="text-button" href="/">
          Back to the record room ↗
        </a>
      </header>
      <main className="live-stage">
        <div className="live-toolbar">
          <span className="eyebrow">YOUR LISTENING ROOM</span>
          {connected && (
            <div>
              <button
                className="chip"
                disabled={busy}
                onClick={() => control(snapshot.state === "quiet" ? "resume" : "quiet")}
              >
                {snapshot.state === "quiet" ? "Resume presence" : "Quiet mode"}
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => control("disconnect")}
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
        {retryAction && (
          <p className="live-notice" role="alert">
            Could not confirm the change with the server. This tab has hidden the snapshot
            and stopped polling.{" "}
            <button className="chip" onClick={() => control(retryAction)}>
              Retry {retryAction}
            </button>{" "}
            Stop the server to clear the local connection if retry fails.
          </p>
        )}
        {failed && (
          <p className="live-notice" role="alert">
            The connection could not be completed. Try again; check the app's redirect URI
            and user allowlist. No new connection was confirmed.
          </p>
        )}
        <div className="live-scene" data-state={snapshot?.state}>
          {track ? (
            <>
              <a
                href={track.url}
                target="_blank"
                rel="noreferrer"
                className="live-art"
                aria-label={`Open ${track.title} in Spotify`}
              >
                {track.artwork ? (
                  <LiveArtwork key={track.artwork} src={track.artwork} />
                ) : (
                  <span className="live-no-art">Artwork unavailable</span>
                )}
              </a>
              <div className="live-copy">
                <p className="eyebrow" role="status">
                  <span className="presence-dot" />
                  {labels[snapshot!.state]}
                </p>
                <a href={track.url} target="_blank" rel="noreferrer">
                  <h1>{track.title}</h1>
                  <p className="hero-artist">{track.artist}</p>
                  <p className="muted">{track.album}</p>
                </a>
                <LiveProgress snapshot={snapshot!} />
                <a
                  className="spotify-attribution"
                  href={track.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Image
                    src="/brand/spotify.svg"
                    width={110}
                    height={30}
                    alt="Spotify"
                    unoptimized
                  />
                  Open Spotify ↗
                </a>
              </div>
            </>
          ) : (
            <div className="live-welcome">
              <span className="live-orbit" aria-hidden="true">
                ◒
              </span>
              <p className="eyebrow">PRESENCE. IN THE MOMENT.</p>
              <h1 role="status">
                {busy
                  ? "Updating your room…"
                  : retryAction
                    ? "Your presence is hidden in this tab"
                    : stale
                      ? "Waiting for a fresh snapshot"
                      : snapshot
                        ? labels[snapshot.state]
                        : "Opening your room…"}
              </h1>
              <p className="muted">
                {snapshot?.state === "quiet"
                  ? "Your presence is hidden. Spotify keeps playing as usual."
                  : snapshot?.state === "restricted"
                    ? "Check your developer app's user allowlist and account eligibility."
                    : snapshot?.state === "rate-limited"
                      ? "We'll check again after Spotify's requested pause."
                      : snapshot?.state === "unsupported"
                        ? "This pilot displays music tracks. Ads, local files and other content stay private."
                        : "Play something in Spotify. Let its artwork fill this space."}
              </p>
              {!connected && snapshot && (
                <form action="/api/spotify/connect" method="post">
                  <button
                    className="pill-button"
                    disabled={snapshot.state === "unconfigured"}
                  >
                    Connect Spotify →
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
        <details
          className="live-privacy"
          open={snapshot?.state === "unconfigured" || snapshot?.state === "disconnected"}
        >
          <summary>About this private session & setup</summary>
          <p>
            This local pilot reads only your current track and playback position. It plays
            no audio, controls nothing, and saves no history. Journey and Vault remain
            fictional.
          </p>
          <p>
            Your access token stays in server memory for at most one hour. Restarting the
            server or expiry requires reconnection. Disconnect clears the token and
            snapshot; you can also remove access in{" "}
            <a
              href="https://www.spotify.com/account/apps/"
              target="_blank"
              rel="noreferrer"
            >
              Spotify Apps
            </a>
            . Quiet clears the current display and pauses requests. No personal data is
            written to disk or sent to analytics or AI.
          </p>
          <p>
            Album artwork loads directly from Spotify's CDN, which receives your IP
            address and may cache images in your browser. This is a local development
            companion, unaffiliated with Spotify. Do not expose this server through a
            tunnel or public host.
          </p>
          <ol>
            <li>
              Create an app in the{" "}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
              >
                Spotify developer dashboard
              </a>
              , select Web API, and add your account under User Management. The developer
              owner needs Premium.
            </li>
            <li>
              Register this exact redirect:{" "}
              <code>http://127.0.0.1:3000/api/spotify/callback</code>
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>. Set{" "}
              <code>PLAYHEAD_LOCAL_SPOTIFY=1</code> and your{" "}
              <code>SPOTIFY_CLIENT_ID</code>. No Client Secret is needed.
            </li>
            <li>
              Restart on <code>127.0.0.1:3000</code>, reload this page, then connect and
              approve the read-only permission.
            </li>
          </ol>
        </details>
      </main>
      <footer className="live-footer">
        Only this session. No saved history.{" "}
        <span>Listen in Spotify · Be here in PLAYHEAD.</span>
      </footer>
    </div>
  );
}
function LiveArtwork({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="live-no-art">Artwork unavailable</span>
  ) : (
    <Image
      src={src}
      width={600}
      height={600}
      alt="Album artwork"
      unoptimized
      onError={() => setFailed(true)}
      referrerPolicy="no-referrer"
    />
  );
}
function LiveProgress({ snapshot }: { snapshot: LivePresence }) {
  const bar = useRef<HTMLSpanElement>(null),
    label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const start = performance.now(),
      age = Math.max(0, Date.now() - snapshot.observedAt);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      drawn = -Infinity;
    const draw = () => {
      if (document.hidden) return;
      const now = performance.now();
      const progress = estimateProgress(snapshot, age + now - start);
      if (progress === null) return;
      if (!reduced.matches || now - drawn >= 1000) {
        if (bar.current)
          bar.current.style.transform = `scaleX(${progress / snapshot.track!.durationMs})`;
        if (label.current) label.current.textContent = clock(progress);
        drawn = now;
      }
      if (snapshot.state === "playing") frame = requestAnimationFrame(draw);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      draw();
    };
    draw();
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [snapshot]);
  return (
    <div className="progress live-progress">
      <p className="sr-only">
        Estimated position {clock(snapshot.progressMs ?? 0)} of{" "}
        {clock(snapshot.track!.durationMs)}. Display only; open Spotify to seek.
      </p>
      <div className="progress-track" aria-hidden="true">
        <span ref={bar} />
      </div>
      <div className="progress-times" aria-hidden="true">
        <span ref={label}>{clock(snapshot.progressMs ?? 0)}</span>
        <span>{clock(snapshot.track!.durationMs)}</span>
      </div>
    </div>
  );
}
