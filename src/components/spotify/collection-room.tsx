"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { JourneyGallery } from "./collection-gallery";
import { VaultGallery } from "./vault-gallery";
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
  return (
    <section
      className="live-collection"
      data-kind={kind}
      hidden={!active}
      aria-label={kind === "recent" ? "Recent Spotify listening" : "Spotify Liked Songs"}
    >
      <div className="collection-heading">
        <div>
          <p className="eyebrow">
            {kind === "recent" ? "YOUR RECENT LISTENING" : "DELIBERATELY KEPT"}
          </p>
          <h1>{kind === "recent" ? "Journey" : "The Vault"}</h1>
          {kind === "vault" && (
            <p className="vault-motto">Some songs pass through. These earned a place.</p>
          )}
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
        {kind === "recent" ? (
          <div className="segmented" aria-label="Journey layout">
            <button aria-pressed={layout === "stack"} onClick={() => setLayout("stack")}>
              Timeline ↕
            </button>
            <button aria-pressed={layout === "shelf"} onClick={() => setLayout("shelf")}>
              Covers ↔
            </button>
          </div>
        ) : (
          <p className="coverage">Liked Songs · Saved by you</p>
        )}
        <button
          className="text-button"
          disabled={busy || !ready}
          onClick={() => setRevision((n) => n + 1)}
        >
          {busy ? "Opening…" : "Refresh"}
        </button>
      </div>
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
          {kind === "vault" ? (
            <VaultGallery key={`${offset}:${page.observedAt}`} items={page.items} />
          ) : (
            <JourneyGallery
              key={`${offset}:${page.observedAt}`}
              items={page.items}
              layout={layout}
            />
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
          <h2>About this listening window</h2>
          <p>
            Up to 50 recent tracks are available here. Earlier years are not connected
            yet. Request <strong>Extended Streaming History</strong> in your Spotify
            privacy settings. Importing that archive is the next stage; this build does
            not import files yet.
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
