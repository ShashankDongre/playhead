"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CollectionPage } from "@/lib/spotify/collection";
import {
  drawerAt,
  nearestPosition,
  nearestTime,
  timeWindow,
} from "@/lib/spotify/navigation";
import { day, time, CollectionArtwork, RecordInspector } from "./record-details";

export function JourneyGallery({
  items,
  layout,
}: {
  items: CollectionPage["items"];
  layout: string;
}) {
  const [position, setPosition] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const instrument = useRef<HTMLDivElement>(null);
  const cards = useRef<Array<HTMLElement | null>>([]);
  const anchors = useRef<Array<HTMLDivElement | null>>([]);
  const opener = useRef<HTMLButtonElement | null>(null);
  const pendingJump = useRef<number | null>(null);
  const programmatic = useRef(false);
  const previousLayout = useRef(layout);
  const [seekRevision, setSeekRevision] = useState(0);
  const drawer = drawerAt(items.length, position);
  const selected = items[drawer.index];
  const window = timeWindow(items);
  const selectedTime = selected ? Date.parse(selected.at) : 0;
  const month = (at: string) =>
    new Intl.DateTimeFormat("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(at));
  const milestones = items
    .slice(drawer.start, drawer.end)
    .map((item, local) => ({
      at: item.at,
      index: drawer.start + local,
    }))
    .filter(
      (_, local, all) => local === 0 || local === all.length - 1 || local % 4 === 0,
    );
  const jump = (index: number) => {
    pendingJump.current = drawerAt(items.length, index).index;
    setPosition(pendingJump.current);
    setSeekRevision((n) => n + 1);
  };
  const timelineKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const index =
      event.key === "Home"
        ? items.length - 1
        : event.key === "End"
          ? 0
          : ["ArrowRight", "ArrowUp"].includes(event.key)
            ? drawer.index - 1
            : ["ArrowLeft", "ArrowDown"].includes(event.key)
              ? drawer.index + 1
              : null;
    if (index === null) return;
    event.preventDefault();
    jump(index);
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
            (instrument.current?.offsetHeight ?? 0) -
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
            : bounds.top + (instrument.current?.offsetHeight ?? 0) + 12;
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
  if (!selected)
    return (
      <p className="collection-empty">
        No displayable tracks in this page. Other items may be unavailable.
      </p>
    );
  const inspectedItem = inspected === null ? null : items[inspected];
  return (
    <>
      {layout === "shelf" && (
        <div
          ref={instrument}
          className="journey-calendar"
          aria-label="Listening timeline"
        >
          <div className="calendar-caption">
            <strong>{month(selected.at)}</strong>
            <time dateTime={selected.at}>
              {day(selected.at)} · {time(selected.at)} UTC
            </time>
            <div className="collection-arrows">
              <button
                className="icon-button"
                disabled={drawer.index === 0}
                aria-label="Newer listen"
                onClick={() => jump(drawer.index - 1)}
              >
                ←
              </button>
              <button
                className="icon-button"
                disabled={drawer.index === items.length - 1}
                aria-label="Older listen"
                onClick={() => jump(drawer.index + 1)}
              >
                →
              </button>
            </div>
          </div>
          <input
            className="calendar-slider"
            type="range"
            min={window.start}
            max={window.end}
            step={1}
            value={selectedTime}
            disabled={window.start === window.end}
            onKeyDown={timelineKey}
            aria-label="Listening date and time"
            aria-valuetext={`${day(selected.at)}, ${time(selected.at)} UTC`}
            onChange={(event) => jump(nearestTime(items, Number(event.target.value)))}
          />
          <div className="calendar-ends">
            <span>
              {day(new Date(window.start).toISOString())} ·{" "}
              {time(new Date(window.start).toISOString())}
            </span>
            <span>
              {day(new Date(window.end).toISOString())} ·{" "}
              {time(new Date(window.end).toISOString())}
            </span>
          </div>
        </div>
      )}
      <div
        className={layout === "stack" ? "collection-with-rail" : "collection-with-shelf"}
      >
        {layout === "stack" && (
          <aside className="journey-milestones" aria-label="Listening chronology">
            <strong>{month(selected.at)}</strong>
            <time dateTime={selected.at}>
              {day(selected.at)} · {time(selected.at)} UTC
            </time>
            <div className="milestone-track">
              <input
                className="calendar-slider vertical-calendar"
                type="range"
                min={window.start}
                max={window.end}
                step={1}
                value={selectedTime}
                disabled={window.start === window.end}
                onKeyDown={timelineKey}
                aria-label="Vertical listening date and time"
                aria-valuetext={`${day(selected.at)}, ${time(selected.at)} UTC`}
                onChange={(event) => jump(nearestTime(items, Number(event.target.value)))}
              />
              <ol>
                {milestones.map(({ at, index }) => (
                  <li
                    key={index}
                    data-current={
                      index <= drawer.index &&
                      !milestones.find((m) => m.index > index && m.index <= drawer.index)
                    }
                  >
                    <button onClick={() => jump(index)}>
                      <span>{day(at)}</span>
                      <strong>{time(at)}</strong>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <div className="chronology-arrows">
              <button
                className="text-button"
                disabled={drawer.index === 0}
                onClick={() => jump(drawer.index - 1)}
              >
                ↑ Newer
              </button>
              <button
                className="text-button"
                disabled={drawer.index === items.length - 1}
                onClick={() => jump(drawer.index + 1)}
              >
                Older ↓
              </button>
            </div>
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
                    <span>PLAYED · {String(index + 1).padStart(2, "0")}</span>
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
      <nav className="drawer-footer" aria-label="Browse loaded listens">
        <button
          className="chip"
          disabled={drawer.start === 0}
          onClick={() => jump(drawer.start - 20)}
        >
          ← Newer listens
        </button>
        <span className="drawer-coverage">
          {drawer.start + 1}–{drawer.end} of {items.length} loaded
        </span>
        <button
          className="chip"
          disabled={drawer.end === items.length}
          onClick={() => jump(drawer.end)}
        >
          Older listens →
        </button>
      </nav>
      {inspectedItem && (
        <RecordInspector
          item={inspectedItem}
          kind="recent"
          onClose={() => setInspected(null)}
          opener={opener.current}
        />
      )}
    </>
  );
}
