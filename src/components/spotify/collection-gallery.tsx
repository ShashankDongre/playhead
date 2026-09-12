"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import type { CollectionKind, CollectionPage } from "@/lib/spotify/collection";
import { dateMarkers, drawerAt, nearestPosition } from "@/lib/spotify/navigation";
import { clock } from "@/lib/demo/room";

const day = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(at));
const time = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(at));

export function CollectionGallery({
  items,
  kind,
  layout,
  offset,
}: {
  items: CollectionPage["items"];
  kind: CollectionKind;
  layout: string;
  offset: number;
}) {
  const [position, setPosition] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const instrument = useRef<HTMLDivElement>(null);
  const cards = useRef<Array<HTMLElement | null>>([]);
  const anchors = useRef<Array<HTMLDivElement | null>>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const pendingJump = useRef<number | null>(null);
  const programmatic = useRef(false);
  const previousLayout = useRef(layout);
  const [seekRevision, setSeekRevision] = useState(0);
  const drawer = drawerAt(items.length, position);
  const selected = items[drawer.index];
  const markers = dateMarkers(items.slice(drawer.start, drawer.end));
  const visibleMarkers = markers.filter(
    (_, i) =>
      i === 0 || i === markers.length - 1 || i % Math.ceil(markers.length / 4) === 0,
  );
  const jump = (index: number) => {
    pendingJump.current = drawerAt(items.length, index).index;
    setPosition(pendingJump.current);
    setSeekRevision((n) => n + 1);
  };
  // Coordinate the real scroll owner, never scroll the whole document or seize wheel input.
  useLayoutEffect(() => {
    const root = gallery.current;
    const stage = root?.closest<HTMLElement>(".live-stage");
    const index =
      pendingJump.current ?? (previousLayout.current !== layout ? position : null);
    previousLayout.current = layout;
    if (!root || !stage || index === null) return;
    programmatic.current = true;
    const local = index - drawer.start;
    if (layout === "shelf") {
      const card = cards.current[local];
      if (card)
        root.scrollTo({
          left:
            root.scrollLeft +
            card.getBoundingClientRect().left -
            root.getBoundingClientRect().left -
            2,
          behavior: "instant",
        });
    } else {
      const anchor = anchors.current[local];
      if (anchor)
        stage.scrollTo({
          top:
            stage.scrollTop +
            anchor.getBoundingClientRect().top -
            stage.getBoundingClientRect().top -
            (instrument.current?.offsetHeight ?? 108) -
            12,
          behavior: "instant",
        });
    }
    pendingJump.current = null;
  }, [position, drawer.start, layout, seekRevision]);
  useEffect(() => {
    const root = gallery.current;
    const stage = root?.closest<HTMLElement>(".live-stage");
    if (!root || !stage) return;
    const owner = layout === "shelf" ? root : stage;
    let frame = 0;
    const userScroll = () => {
      programmatic.current = false;
    };
    const sync = () => {
      if (programmatic.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const elements = (layout === "shelf" ? cards : anchors).current.slice(
          0,
          drawer.end - drawer.start,
        );
        const coordinates = elements.map((el) => {
          const rect = el?.getBoundingClientRect();
          return (layout === "shelf" ? rect?.left : rect?.top) ?? Infinity;
        });
        const bounds = owner.getBoundingClientRect();
        const target =
          layout === "shelf"
            ? bounds.left + 2
            : bounds.top + (instrument.current?.offsetHeight ?? 108) + 12;
        // End alignment still allows the final card to be selected when several fit.
        const end =
          layout === "shelf" &&
          root.scrollWidth > root.clientWidth + 2 &&
          root.scrollLeft + root.clientWidth >= root.scrollWidth - 2;
        setPosition(
          drawer.start +
            (end ? coordinates.length - 1 : nearestPosition(coordinates, target)),
        );
      });
    };
    owner.addEventListener("scroll", sync, { passive: true });
    for (const name of ["wheel", "touchstart", "pointerdown", "keydown"])
      owner.addEventListener(name, userScroll, { passive: true });
    return () => {
      owner.removeEventListener("scroll", sync);
      for (const name of ["wheel", "touchstart", "pointerdown", "keydown"])
        owner.removeEventListener(name, userScroll);
      cancelAnimationFrame(frame);
    };
  }, [layout, drawer.start, drawer.end]);
  useEffect(() => {
    if (inspected === null) return;
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      opener.current?.focus({ preventScroll: true });
    };
  }, [inspected]);
  if (!selected)
    return (
      <p className="collection-empty">
        No displayable tracks in this page. Other items may be unavailable.
      </p>
    );
  const inspectedItem = inspected === null ? null : items[inspected];
  return (
    <>
      <div
        ref={instrument}
        className="time-instrument"
        aria-label={kind === "vault" ? "Saved collection position" : "Listening timeline"}
      >
        <div className="instrument-caption">
          <span>
            {kind === "vault"
              ? `DRAWER ${offset / 50 + 1} · ${drawer.start / 20 + 1}`
              : "THROUGH THIS WINDOW"}
          </span>
          <time dateTime={selected.at}>
            {day(selected.at)} <span>{time(selected.at)} UTC</span>
          </time>
          <span>
            {drawer.index + 1} / {items.length} in this page
          </span>
        </div>
        <input
          className="time-ruler"
          type="range"
          min={0}
          max={Math.max(0, items.length - 1)}
          value={drawer.index}
          disabled={items.length < 2}
          aria-label={
            kind === "vault" ? "Explore saved records" : "Explore listening records"
          }
          aria-valuetext={`${drawer.index + 1} of ${items.length}, ${day(selected.at)}, ${time(selected.at)} UTC`}
          onChange={(event) => jump(Number(event.target.value))}
        />
        <div className="instrument-ends">
          <span>{day(items[0].at)}</span>
          <span>
            Record position · {kind === "vault" ? "saved dates" : "played dates"}
          </span>
          <span>{day(items[items.length - 1].at)}</span>
        </div>
      </div>
      <div className="drawer-tools">
        <div className="date-stops" aria-label="Dates in this drawer">
          {visibleMarkers.map((marker) => (
            <button
              key={marker.day}
              onClick={() => jump(drawer.start + marker.index)}
              aria-current={selected.at.slice(0, 10) === marker.day ? "date" : undefined}
            >
              {day(marker.day)}
            </button>
          ))}
        </div>
        <div className="collection-arrows">
          <button
            className="icon-button"
            disabled={drawer.index === 0}
            aria-label="Previous record"
            onClick={() => jump(drawer.index - 1)}
          >
            ←
          </button>
          <button
            className="icon-button"
            disabled={drawer.index === items.length - 1}
            aria-label="Next record"
            onClick={() => jump(drawer.index + 1)}
          >
            →
          </button>
        </div>
      </div>
      <div
        className={layout === "stack" ? "collection-with-rail" : "collection-with-shelf"}
      >
        {layout === "stack" && (
          <aside className="live-time-rail" aria-label="Current record in time">
            <p className="eyebrow">
              {kind === "vault" ? "SAVED TO YOUR SHELF" : "IN THE RECORD"}
            </p>
            <strong>{selected.at.slice(0, 4)}</strong>
            <time dateTime={selected.at}>
              {day(selected.at)}
              <br />
              {time(selected.at)} UTC
            </time>
            <input
              className="vertical-ruler"
              type="range"
              min={0}
              max={Math.max(0, items.length - 1)}
              value={drawer.index}
              disabled={items.length < 2}
              aria-label="Vertical record position"
              aria-valuetext={`${drawer.index + 1} of ${items.length}, ${day(selected.at)}, ${time(selected.at)} UTC`}
              onChange={(event) => jump(Number(event.target.value))}
            />
            <span>
              {String(drawer.index + 1).padStart(2, "0")} / {items.length}
            </span>
          </aside>
        )}
        <div
          ref={gallery}
          className={layout === "shelf" ? "live-covers" : "live-history-stack"}
          tabIndex={0}
          role="region"
          aria-label="Album covers"
        >
          {items.slice(drawer.start, drawer.end).map(({ track, at }, local) => {
            const index = drawer.start + local;
            return (
              <Fragment key={`${track.url}:${at}:${index}`}>
                {layout === "stack" && (
                  <div
                    ref={(el) => {
                      anchors.current[local] = el;
                    }}
                    className="record-anchor"
                    aria-hidden="true"
                  />
                )}
                <article
                  ref={(el) => {
                    cards.current[local] = el;
                  }}
                  className="live-record"
                  data-selected={index === drawer.index}
                >
                  <div className="record-stamp">
                    <span>
                      {kind === "vault" ? "KEPT" : "PLAYED"} ·{" "}
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <time dateTime={at}>
                      {day(at)} · {time(at)} UTC
                    </time>
                  </div>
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
                    </div>
                  </a>
                  <button
                    className="inspect-record"
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setInspected(index);
                    }}
                  >
                    Inspect record ↗
                  </button>
                </article>
              </Fragment>
            );
          })}
        </div>
      </div>
      <div className="drawer-footer">
        <button
          className="chip"
          disabled={drawer.start === 0}
          onClick={() => jump(drawer.start - 20)}
        >
          ← Previous drawer
        </button>
        <a
          href={
            kind === "vault"
              ? "https://open.spotify.com/collection/tracks"
              : "https://open.spotify.com/"
          }
          target="_blank"
          rel="noreferrer"
        >
          Keep exploring in Spotify ↗
        </a>
        <button
          className="chip"
          disabled={drawer.end === items.length}
          onClick={() => jump(drawer.end)}
        >
          Next drawer →
        </button>
      </div>
      {inspectedItem && (
        <dialog
          ref={dialog}
          className="record-inspector"
          aria-labelledby="inspected-title"
          onCancel={() => setInspected(null)}
          onClose={() => setInspected(null)}
        >
          <div className="inspector-top">
            <span className="eyebrow">
              {kind === "vault" ? "FROM YOUR VAULT" : "FROM YOUR JOURNEY"}
            </span>
            <button className="chip" autoFocus onClick={() => setInspected(null)}>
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
                  : "One moment in Spotify’s recent drawer. Earlier listening may be missing."}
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
      )}
    </>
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
