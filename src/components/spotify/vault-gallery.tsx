"use client";

import { useRef, useState } from "react";
import type { CollectionPage } from "@/lib/spotify/collection";
import { drawerAt } from "@/lib/spotify/navigation";
import {
  groupSaved,
  sortSaved,
  sortGroups,
  toggleRepeat,
  repeatPicks,
  type VaultSort,
} from "@/lib/spotify/vault";
import { CollectionArtwork, RecordInspector } from "./record-details";

type Mode = "artists" | "albums" | "songs" | "repeat";
const modes = [
  ["artists", "Artists"],
  ["albums", "Albums"],
  ["songs", "All songs"],
  ["repeat", "On repeat"],
] as const;

/** The saved page is an index to explore, not a playback chronology. */
export function VaultGallery({ items }: { items: CollectionPage["items"] }) {
  const [mode, setMode] = useState<Mode>("artists");
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [sort, setSort] = useState<VaultSort>("saved");
  const [picks, setPicks] = useState<Set<string>>(() => new Set());
  const [inspected, setInspected] = useState<CollectionPage["items"][number] | null>(
    null,
  );
  const opener = useRef<HTMLButtonElement | null>(null);
  const wall = useRef<HTMLDivElement | null>(null);
  const modeButtons = useRef<HTMLDivElement | null>(null);
  const groups =
    mode === "artists" || mode === "albums" ? sortGroups(groupSaved(items, mode)) : [];
  const selected = groups.find((group) => group.key === groupKey);
  const indexView = (mode === "artists" || mode === "albums") && !selected;
  const records = sortSaved(
    mode === "repeat" ? repeatPicks(items, picks) : (selected?.items ?? items),
    sort,
  );
  const length = indexView ? groups.length : records.length;
  const set = drawerAt(length, position);
  const turn = (index: number) => {
    setPosition(index);
    wall.current?.closest(".live-stage")?.scrollTo({ top: 0, behavior: "instant" });
  };
  if (!items.length)
    return <p className="collection-empty">No displayable saved records in this page.</p>;
  return (
    <div className="vault-archive" ref={wall}>
      <div className="vault-browse-bar">
        <div
          ref={modeButtons}
          className="vault-browse-modes"
          role="group"
          aria-label="Browse saved collection"
        >
          {modes.map(([value, label]) => (
            <button
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value);
                setGroupKey(null);
                turn(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <span>From this loaded page · {items.length} saved songs</span>
      </div>
      <div className="vault-view-tools">
        <p>
          {mode === "repeat"
            ? "Picked by you · temporary picks for this visit, not play counts. Picks clear when you leave Vault or reload its page."
            : indexView
              ? "An A–Z index of the saved music on this page."
              : "Your saved music, in the order you choose."}
        </p>
        {!indexView && (
          <label>
            Sort songs
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as VaultSort);
                turn(0);
              }}
            >
              <option value="saved">Recently saved</option>
              <option value="artist">Artist A–Z</option>
              <option value="album">Album A–Z</option>
            </select>
          </label>
        )}
      </div>
      {mode === "repeat" && !records.length && (
        <div className="vault-repeat-empty">
          <span aria-hidden="true">↻</span>
          <h2>The ones you keep coming back to.</h2>
          <p>
            Open a saved song and mark it On repeat to make your own shelf for this visit.
          </p>
          <button
            className="chip"
            onClick={() => {
              setMode("songs");
              turn(0);
            }}
          >
            Choose from saved songs →
          </button>
        </div>
      )}
      <div className="vault-shelf-caption">
        {selected ? (
          <div className="vault-breadcrumb">
            <button
              className="text-button"
              autoFocus
              onClick={() => {
                setGroupKey(null);
                turn(0);
                modeButtons.current
                  ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
                  ?.focus();
              }}
            >
              ← {mode === "artists" ? "Artists" : "Albums"}
            </button>
            <strong>{selected.title}</strong>
          </div>
        ) : (
          <span>
            {indexView
              ? `Your ${mode}`
              : mode === "repeat"
                ? "Your On repeat shelf"
                : "Your saved songs"}
          </span>
        )}
        <span role="status">
          {length ? set.start + 1 : 0}–{set.end} of {length} {indexView ? mode : "songs"}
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
            disabled={set.end === length}
            onClick={() => turn(set.end)}
          >
            →
          </button>
        </div>
      </div>
      <div className="vault-cover-wall" aria-label="Saved record collection">
        {indexView
          ? groups.slice(set.start, set.end).map((group) => (
              <article className="vault-record vault-group" key={group.key}>
                <button
                  className="vault-group-open"
                  onClick={() => {
                    setGroupKey(group.key);
                    turn(0);
                  }}
                  aria-label={`Browse saved songs: ${group.title}`}
                >
                  <CollectionArtwork
                    key={group.items[0].track.artwork}
                    src={group.items[0].track.artwork}
                  />
                  <span className="vault-group-title">{group.title}</span>
                  <span className="vault-group-subtitle">
                    {group.subtitle} <span aria-hidden="true">↗</span>
                  </span>
                </button>
              </article>
            ))
          : records.slice(set.start, set.end).map((item, local) => (
              <article
                className="vault-record"
                key={`${item.track.url}:${item.at}:${set.start + local}`}
              >
                <a
                  href={item.track.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${item.track.title} by ${item.track.artist} in Spotify`}
                >
                  <CollectionArtwork key={item.track.artwork} src={item.track.artwork} />
                  <h2>{item.track.title}</h2>
                  <p>{item.track.artist}</p>
                </a>
                <button
                  className="inspect-record"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setInspected(item);
                  }}
                >
                  Record details ↗
                </button>
                <button
                  className="repeat-pick"
                  aria-pressed={picks.has(item.track.url)}
                  aria-label={`${picks.has(item.track.url) ? "Remove" : "Mark"} ${item.track.title} ${picks.has(item.track.url) ? "from" : "as"} On repeat`}
                  onClick={() => {
                    setPicks((current) => toggleRepeat(current, item.track.url));
                    if (mode === "repeat")
                      modeButtons.current
                        ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
                        ?.focus({ preventScroll: true });
                  }}
                >
                  {picks.has(item.track.url)
                    ? "↻ On repeat · remove"
                    : "↻ Mark On repeat"}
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
      {inspected && (
        <RecordInspector
          item={inspected}
          kind="vault"
          onClose={() => setInspected(null)}
          opener={opener.current}
        />
      )}
    </div>
  );
}
