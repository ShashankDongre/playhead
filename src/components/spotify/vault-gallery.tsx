"use client";

import { useRef, useState } from "react";
import type { CollectionPage } from "@/lib/spotify/collection";
import { drawerAt } from "@/lib/spotify/navigation";
import { CollectionArtwork, RecordInspector } from "./record-details";

/** Saving is a collection, not a playback chronology. */
export function VaultGallery({ items }: { items: CollectionPage["items"] }) {
  const [position, setPosition] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const wall = useRef<HTMLDivElement | null>(null);
  const set = drawerAt(items.length, position);
  const turn = (index: number) => {
    setPosition(index);
    wall.current?.closest(".live-stage")?.scrollTo({ top: 0, behavior: "instant" });
  };
  if (!items.length)
    return <p className="collection-empty">No displayable saved records in this page.</p>;
  return (
    <div className="vault-archive" ref={wall}>
      <div className="vault-shelf-caption">
        <span>Your saved records</span>
        <span>
          {set.start + 1}–{set.end} of {items.length} loaded
        </span>
        <div className="collection-arrows">
          <button
            className="icon-button"
            aria-label="Previous saved covers"
            disabled={set.start === 0}
            onClick={() => turn(set.start - 20)}
          >
            ←
          </button>
          <button
            className="icon-button"
            aria-label="Next saved covers"
            disabled={set.end === items.length}
            onClick={() => turn(set.end)}
          >
            →
          </button>
        </div>
      </div>
      <div className="vault-cover-wall" aria-label="Saved record collection">
        {items.slice(set.start, set.end).map(({ track, at }, local) => (
          <article
            className="vault-record"
            key={`${track.url}:${at}:${set.start + local}`}
          >
            <a
              href={track.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${track.title} by ${track.artist} in Spotify`}
            >
              <CollectionArtwork key={track.artwork} src={track.artwork} />
              <h2>{track.title}</h2>
              <p>{track.artist}</p>
            </a>
            <button
              className="inspect-record"
              onClick={(event) => {
                opener.current = event.currentTarget;
                setInspected(set.start + local);
              }}
            >
              Record details ↗
            </button>
          </article>
        ))}
      </div>
      <a
        className="vault-spotify-link"
        href="https://open.spotify.com/collection/tracks"
        target="_blank"
        rel="noreferrer"
      >
        Keep exploring your Liked Songs in Spotify ↗
      </a>
      {inspected !== null && items[inspected] && (
        <RecordInspector
          item={items[inspected]}
          kind="vault"
          onClose={() => setInspected(null)}
          opener={opener.current}
        />
      )}
    </div>
  );
}
