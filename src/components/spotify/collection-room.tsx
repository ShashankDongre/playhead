"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { CollectionKind, CollectionPage } from "@/lib/spotify/collection";

export function CollectionRoom({
  kind,
  active,
}: {
  kind: CollectionKind;
  active: boolean;
}) {
  const [page, setPage] = useState<CollectionPage | null>(null);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [layout, setLayout] = useState(kind === "recent" ? "stack" : "shelf");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(true);
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let expiry: ReturnType<typeof setTimeout>;
    let cooldown: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    const load = async () => {
      if (document.hidden) return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      setBusy(true);
      setPage(null);
      setReady(false);
      try {
        const response = await fetch(`/api/spotify/${kind}?offset=${offset}`, {
          cache: "no-store",
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(15000)]),
        });
        const data: CollectionPage = await response.json();
        if (stopped || current.signal.aborted) return;
        if (!Array.isArray(data.items) || !Number.isFinite(data.retryAfterMs))
          throw new Error("Invalid page");
        setPage(data);
        // No collection polling. A page is an explicitly dated snapshot; hide it
        // after a short viewing window or when this tab leaves the foreground.
        expiry = setTimeout(
          () => setPage(null),
          Math.max(0, 120000 - (Date.now() - data.observedAt)),
        );
        cooldown = setTimeout(
          () => setReady(true),
          Math.min(2147483647, Math.max(3000, data.retryAfterMs)),
        );
      } catch {
        if (stopped || current.signal.aborted) return;
        setPage({
          state: "error",
          items: [],
          nextOffset: null,
          observedAt: Date.now(),
          retryAfterMs: 30000,
        });
        cooldown = setTimeout(() => setReady(true), 30000);
      } finally {
        if (!stopped && !current.signal.aborted) setBusy(false);
      }
    };
    const visibility = () => {
      controller?.abort();
      clearTimeout(expiry);
      clearTimeout(cooldown);
      setPage(null);
      if (!document.hidden) void load();
    };
    void load();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stopped = true;
      controller?.abort();
      clearTimeout(expiry);
      clearTimeout(cooldown);
      setPage(null);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, kind, offset, revision]);
  const scroll = (direction: number) =>
    shelf.current?.scrollBy({
      left: direction * shelf.current.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  return (
    <section
      className="live-collection"
      hidden={!active}
      aria-label={kind === "recent" ? "Recent Spotify listening" : "Spotify Liked Songs"}
    >
      <div className="collection-heading">
        <div>
          <p className="eyebrow">
            {kind === "recent" ? "YOUR RECENT LISTENING" : "DELIBERATELY KEPT"}
          </p>
          <h1>{kind === "recent" ? "Journey" : "The Vault"}</h1>
        </div>
        <a
          className="spotify-attribution"
          href="https://open.spotify.com/"
          target="_blank"
          rel="noreferrer"
        >
          <Image
            src="/brand/spotify.svg"
            width={90}
            height={25}
            alt="Spotify"
            unoptimized
          />
        </a>
      </div>
      <div className="collection-tools">
        <div className="segmented" aria-label="Collection layout">
          <button aria-pressed={layout === "stack"} onClick={() => setLayout("stack")}>
            Stack ↕
          </button>
          <button aria-pressed={layout === "shelf"} onClick={() => setLayout("shelf")}>
            Shelf ↔
          </button>
        </div>
        {layout === "shelf" && (
          <div className="collection-arrows">
            <button
              className="icon-button"
              aria-label="Previous covers"
              onClick={() => scroll(-1)}
            >
              ←
            </button>
            <button
              className="icon-button"
              aria-label="Next covers"
              onClick={() => scroll(1)}
            >
              →
            </button>
          </div>
        )}
        <button
          className="chip"
          disabled={busy || !ready}
          onClick={() => setRevision((n) => n + 1)}
        >
          {busy ? "Opening…" : ready ? "Refresh" : "Snapshot held"}
        </button>
      </div>
      <p className="coverage">
        {kind === "recent"
          ? "Recent tracks supplied by Spotify · Up to 50 · Not your lifetime archive"
          : "Your current Liked Songs · 50 per page · Saved dates are not listening dates"}
      </p>
      {page?.state === "scope-required" ? (
        <div className="collection-empty">
          <h2>Bring your collection in.</h2>
          <p>
            Allow read access to recent listening and Liked Songs. This replaces the
            current connection. Everything stays in this temporary local session.
          </p>
          <form action="/api/spotify/connect" method="post">
            <input type="hidden" name="collection" value="1" />
            <button className="pill-button">Connect collection →</button>
          </form>
        </div>
      ) : page?.state === "ready" ? (
        <>
          <div
            ref={shelf}
            className={layout === "shelf" ? "live-covers" : "live-history-stack"}
            tabIndex={0}
            role="region"
            aria-label="Album covers"
          >
            {page.items.map(({ track, at }, index) => (
              <article key={`${track.url}:${at}:${index}`} className="live-record">
                <time dateTime={at}>
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "UTC",
                  }).format(new Date(at))}{" "}
                  UTC
                </time>
                <a
                  href={track.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${track.title} by ${track.artist} in Spotify`}
                >
                  <CollectionArtwork key={track.artwork} src={track.artwork} />
                  <div>
                    <h2>{track.title}</h2>
                    <p>{track.artist}</p>
                    <p className="muted">{track.album}</p>
                    <span className="coverage">Open in Spotify ↗</span>
                  </div>
                </a>
              </article>
            ))}
          </div>
          {!page.items.length && (
            <p className="collection-empty">
              No displayable tracks in this page. Other items may be unavailable.
            </p>
          )}
          {kind === "vault" && (
            <div className="collection-pagination">
              <button
                className="chip"
                disabled={offset === 0 || busy}
                onClick={() => setOffset(Math.max(0, offset - 50))}
              >
                Previous page
              </button>
              <span>Page {offset / 50 + 1}</span>
              <button
                className="chip"
                disabled={page.nextOffset === null || busy}
                onClick={() => {
                  if (page.nextOffset !== null) setOffset(page.nextOffset);
                }}
              >
                Next page
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="collection-empty" role="status">
          {busy
            ? "Opening this part of your room…"
            : page?.state === "rate-limited"
              ? "Requests are paused. Refresh becomes available after the cooldown."
              : page?.state === "restricted"
                ? "Spotify restricted this request. Check the account allowlist and granted permissions."
                : page?.state === "waiting"
                  ? "A request is already settling. Refresh will be available shortly."
                  : page?.state === "disconnected"
                    ? "Reconnect Spotify to open your collection."
                    : "Refresh to open a current snapshot."}
        </p>
      )}
      {kind === "recent" && (
        <aside className="archive-note">
          <h2>The years before this?</h2>
          <p>
            Spotify’s recent feed is a window, not your entire past. Request{" "}
            <strong>Extended Streaming History</strong> in your Spotify privacy settings.
            Importing that archive is the next stage; this build does not import files
            yet.
          </p>
          <a
            href="https://www.spotify.com/account/privacy/"
            target="_blank"
            rel="noreferrer"
          >
            Request my history ↗
          </a>
          <a href="/">Explore the fictional years demo ↗</a>
        </aside>
      )}
    </section>
  );
}
function CollectionArtwork({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <Image
      src={src}
      width={600}
      height={600}
      alt="Album artwork"
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="live-no-art">Artwork unavailable</span>
  );
}
