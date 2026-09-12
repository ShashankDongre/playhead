"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Artwork } from "./artwork";
import { RecordShelf } from "./record-shelf";
import { dateLabel, dayLabel, type Play, type Track } from "@/lib/demo/room";
import {
  monthIndex,
  monthValue,
  periodLabel,
  timelinePlays,
  validDay,
  type Period,
} from "@/lib/demo/timeline";

type OpenRecord = (track: Track, opener: HTMLElement) => void;

export function Journey({
  plays,
  tracks,
  start,
  asOf,
  onOpen,
}: {
  plays: Play[];
  tracks: Map<string, Track>;
  start: string;
  asOf: string;
  onOpen: OpenRecord;
}) {
  const [period, setPeriod] = useState<Period>({ kind: "all" });
  const [layout, setLayout] = useState("stack");
  const selected = timelinePlays(plays, period);
  const first = monthIndex(start);
  const last = monthIndex(asOf);
  const month =
    period.kind === "month" || period.kind === "day" ? monthIndex(period.value) : last;
  const selectMonth = (value: number) =>
    setPeriod({ kind: "month", value: monthValue(value) });
  const label = periodLabel(period);
  const selectionKey = `${period.kind}:${"value" in period ? period.value : ""}`;
  return (
    <>
      <div className="view-heading">
        <div>
          <p className="eyebrow">YOUR MUSIC, THROUGH TIME</p>
          <h1 id="journey-title">{label}</h1>
        </div>
        <div className="segmented" aria-label="Journey layout">
          <button aria-pressed={layout === "shelf"} onClick={() => setLayout("shelf")}>
            Shelf <span aria-hidden="true">↔</span>
          </button>
          <button aria-pressed={layout === "stack"} onClick={() => setLayout("stack")}>
            Stack <span aria-hidden="true">↕</span>
          </button>
        </div>
      </div>
      <div className="journey-filters" aria-label="Explore a month or day">
        <div className="time-console">
          <div className="period-presets">
            <button
              className="chip"
              aria-pressed={period.kind === "recent"}
              onClick={() => setPeriod({ kind: "recent" })}
            >
              Recent
            </button>
            <button
              className="chip"
              aria-pressed={period.kind === "all"}
              onClick={() => setPeriod({ kind: "all" })}
            >
              All history
            </button>
          </div>
          <div className="month-control">
            <label htmlFor="month-range">
              {period.kind === "month" || period.kind === "day"
                ? monthValue(month)
                : "Explore by month"}
            </label>
            <input
              id="month-range"
              type="range"
              min={first}
              max={last}
              step={1}
              value={month}
              aria-label="Explore month"
              aria-valuetext={periodLabel({ kind: "month", value: monthValue(month) })}
              onChange={(event) => selectMonth(Number(event.currentTarget.value))}
              onPointerUp={(event) => selectMonth(Number(event.currentTarget.value))}
              onKeyDown={(event) => {
                if (event.key === "Home" || event.key === "End") {
                  event.preventDefault();
                  selectMonth(event.key === "Home" ? first : last);
                }
              }}
            />
            <div className="range-years" aria-hidden="true">
              <span>{start.slice(0, 4)}</span>
              <span>{asOf.slice(0, 4)}</span>
            </div>
          </div>
          <label className="date-control">
            Jump to a day
            <input
              type="date"
              aria-label="Explore exact date"
              min={start.slice(0, 10)}
              max={asOf.slice(0, 10)}
              value={period.kind === "day" ? period.value : ""}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (!value) setPeriod({ kind: "recent" });
                else if (validDay(value, start, asOf)) setPeriod({ kind: "day", value });
              }}
            />
          </label>
        </div>
      </div>
      <p className="selection-status coverage" role="status">
        {selected.length} recorded listens · {label} · Partial sample history · UTC
      </p>
      {selected.length === 0 ? (
        <div className="empty-period">
          <span aria-hidden="true">◌</span>
          <h2>A gap in the record.</h2>
          <p>No recorded listening for {label} in this demo.</p>
          <p className="muted">
            Missing history is not silence. Try another month or day.
          </p>
          <button className="pill-button" onClick={() => setPeriod({ kind: "all" })}>
            Explore all history →
          </button>
        </div>
      ) : layout === "shelf" ? (
        <RecordShelf key={selectionKey} label="Listening history">
          {selected.map((play) => {
            const track = tracks.get(play.trackId)!;
            return (
              <button
                key={play.id}
                data-play-id={play.id}
                className="trail-record"
                onClick={(event) => onOpen(track, event.currentTarget)}
                aria-label={`View record: ${track.title}, ${dateLabel(play.playedAt)}, ${play.playedAt.slice(11, 16)} UTC`}
              >
                <span className="card-date">
                  {dayLabel(play.playedAt, asOf)}{" "}
                  <time dateTime={play.playedAt}>{play.playedAt.slice(11, 16)}</time>
                </span>
                <Artwork track={track} />
                <strong>{track.title}</strong>
                <span className="card-artist">{track.artist}</span>
                <span className="card-album">{track.album}</span>
              </button>
            );
          })}
        </RecordShelf>
      ) : (
        <RecordStack
          key={selectionKey}
          plays={selected}
          tracks={tracks}
          asOf={asOf}
          onOpen={onOpen}
        />
      )}
    </>
  );
}

function RecordStack({
  plays,
  tracks,
  asOf,
  onOpen,
}: {
  plays: Play[];
  tracks: Map<string, Track>;
  asOf: string;
  onOpen: OpenRecord;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const scroller = ref.current!.closest<HTMLElement>("#journey")!;
    let frame = 0;
    const measure = () => {
      const top = scroller.getBoundingClientRect().top;
      let current = 0;
      ref.current!.querySelectorAll<HTMLElement>(".stack-card").forEach((card, index) => {
        if (card.getBoundingClientRect().top <= top + 68) current = index;
      });
      setActive(current);
    };
    const scroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    scroller.addEventListener("scroll", scroll, { passive: true });
    const observer = new ResizeObserver(scroll);
    observer.observe(scroller);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scroller.removeEventListener("scroll", scroll);
    };
  }, []);
  const jump = (index: number) => {
    const node = ref.current!;
    const scroller = node.closest<HTMLElement>("#journey")!;
    // Sum flow heights: sticky offsetTop changes while scrolling, and zoom can
    // increase individual card heights. Never infer dates from a pixel distance.
    const cards = [...node.querySelectorAll<HTMLElement>(".stack-card")];
    const top = cards
      .slice(0, index)
      .reduce(
        (total, card) =>
          total + card.offsetHeight + parseFloat(getComputedStyle(card).marginBottom),
        0,
      );
    scroller.scrollTo({
      top:
        top +
        node.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        12,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  return (
    <div className="stack-layout">
      <aside className="chronology" aria-label="Chronological position">
        <p className="eyebrow">THROUGH THE YEARS</p>
        <nav className="year-markers" aria-label="Jump to recorded year">
          {[...new Set(plays.map((play) => play.playedAt.slice(0, 4)))].map((year) => (
            <button
              key={year}
              aria-current={plays[active].playedAt.startsWith(year) ? "date" : undefined}
              onClick={() =>
                jump(plays.findIndex((play) => play.playedAt.startsWith(year)))
              }
            >
              {year}
            </button>
          ))}
        </nav>
        <p className="rail-date">{dateLabel(plays[active].playedAt)}</p>
        <span className="coverage">
          {active + 1} / {plays.length} records
        </span>
        <time className="rail-time" dateTime={plays[active].playedAt}>
          {plays[active].playedAt.slice(11, 16)} UTC
        </time>
        <div className="chronology-controls">
          <button
            className="icon-button"
            aria-label="Newer record"
            disabled={active === 0}
            onClick={() => jump(active - 1)}
          >
            ↑
          </button>
          <input
            className="record-position"
            type="range"
            min={0}
            max={plays.length - 1}
            value={active}
            aria-label="Position in listening history"
            aria-valuetext={`${active + 1} of ${plays.length}, ${dateLabel(plays[active].playedAt)}, ${plays[active].playedAt.slice(11, 16)} UTC`}
            onChange={(event) => jump(Number(event.currentTarget.value))}
          />
          <button
            className="icon-button"
            aria-label="Older record"
            disabled={active === plays.length - 1}
            onClick={() => jump(active + 1)}
          >
            ↓
          </button>
        </div>
        <p className="coverage">
          Scroll into the past ↓<br />
          Partial history, with gaps.
        </p>
      </aside>
      <div
        className="stack-scroll"
        ref={ref}
        role="region"
        aria-label="Stacked listening history"
        tabIndex={0}
      >
        {plays.map((play, index) => {
          const track = tracks.get(play.trackId)!;
          return (
            <article
              className="stack-card"
              key={play.id}
              data-play-id={play.id}
              style={
                {
                  "--stack-offset": `${Math.min(index, 5) * 6}px`,
                  zIndex: index + 1,
                } as CSSProperties
              }
            >
              <div className="stack-stamp">
                <span>
                  {String(index + 1).padStart(2, "0")} /{" "}
                  {String(plays.length).padStart(2, "0")}
                </span>
                <time dateTime={play.playedAt}>
                  {dateLabel(play.playedAt)} · {play.playedAt.slice(11, 16)} UTC
                </time>
              </div>
              <div className="stack-record">
                <button
                  className="art-button"
                  aria-label={`View stacked record: ${track.title}, ${track.artist}`}
                  onClick={(event) => onOpen(track, event.currentTarget)}
                >
                  <Artwork track={track} />
                </button>
                <div>
                  <p className="eyebrow">{dayLabel(play.playedAt, asOf)}</p>
                  <h2>{track.title}</h2>
                  <p className="hero-artist">{track.artist}</p>
                  <p className="muted">{track.album}</p>
                  <button
                    className="text-button"
                    onClick={(event) => onOpen(track, event.currentTarget)}
                  >
                    Inside this record ↗
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        <p className="stack-end coverage">
          The edge of this selection. Other listening may be missing.
        </p>
      </div>
    </div>
  );
}
