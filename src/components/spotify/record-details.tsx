"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { CollectionKind, CollectionPage } from "@/lib/spotify/collection";
import { clock } from "@/lib/demo/room";
export const day = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(at));
export const time = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(at));

export function CollectionArtwork({ src }: { src: string | null }) {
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

export function RecordInspector({
  item: inspectedItem,
  kind,
  onClose,
  opener,
}: {
  item: CollectionPage["items"][number];
  kind: CollectionKind;
  onClose: () => void;
  opener: HTMLButtonElement | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      opener?.focus({ preventScroll: true });
    };
  }, [opener]);
  return (
    <dialog
      ref={dialog}
      className="record-inspector"
      aria-labelledby="inspected-title"
      onCancel={() => onClose()}
      onClose={() => onClose()}
    >
      <div className="inspector-top">
        <span className="eyebrow">
          {kind === "vault" ? "FROM YOUR VAULT" : "FROM YOUR JOURNEY"}
        </span>
        <button className="chip" autoFocus onClick={() => onClose()}>
          Close ×
        </button>
      </div>
      <div className="inspector-body">
        <a
          href={inspectedItem.track.url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open record in Spotify"
        >
          <CollectionArtwork
            key={inspectedItem.track.artwork}
            src={inspectedItem.track.artwork}
          />
        </a>
        <div>
          <h2 id="inspected-title">{inspectedItem.track.title}</h2>
          <p>{inspectedItem.track.artist}</p>
          <dl>
            <dt>Album</dt>
            <dd>{inspectedItem.track.album}</dd>
            <dt>{kind === "vault" ? "Saved in Spotify" : "Played at"}</dt>
            <dd>
              {day(inspectedItem.at)} · {time(inspectedItem.at)} UTC
            </dd>
            <dt>Track length</dt>
            <dd>{clock(inspectedItem.track.durationMs)}</dd>
          </dl>
          <p className="muted">
            {kind === "vault"
              ? "A song you chose to keep. This is its saved date, not your first listen."
              : "One moment in Spotify’s recent listening window. Earlier listening may be missing."}
          </p>
          <a
            className="spotify-attribution"
            href={inspectedItem.track.url}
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
            Open Spotify ↗
          </a>
        </div>
      </div>
    </dialog>
  );
}
