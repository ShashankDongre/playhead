"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type fixture from "../../../contracts/p0/fixture-v0.1.json";
import { Artwork } from "./artwork";
import {
  clock,
  dateLabel,
  dayLabel,
  presenceAt,
  recentPlays,
  repeatPlays,
  returnedPlay,
  savedSelection,
  type Scenario,
  type Selection,
  type Track,
} from "@/lib/demo/room";

type Pack = typeof fixture;
type Overlay =
  | { kind: "record"; track: Track; cited?: string; opener: HTMLElement }
  | { kind: "listening"; opener: HTMLElement }
  | null;
type Anchor = { revision: number; at: number } | null;
const labels: Record<string, string> = {
  playing: "Playing in demo",
  paused: "Paused in demo",
  stale: "Last observed in demo — not live",
  quiet: "Quiet mode — presence hidden",
  empty: "Nothing playing in this demo",
  loading: "Loading demo state",
  error: "Demo state unavailable",
};

function Progress({
  snapshot,
  duration,
  asOf,
  anchor,
  revision,
  state,
}: {
  snapshot: Scenario;
  duration: number;
  asOf: string;
  anchor: RefObject<Anchor>;
  revision: number;
  state: string;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const initial = presenceAt(snapshot, duration, 0, asOf).progressMs ?? 0;
  useEffect(() => {
    let frame = 0;
    let lastDraw = -Infinity;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const draw = () => {
      if (document.hidden) return;
      const now = performance.now();
      if (!reduced.matches || now - lastDraw >= 1000) {
        const elapsed =
          anchor.current?.revision === revision ? now - anchor.current.at : 0;
        const value = presenceAt(snapshot, duration, elapsed, asOf).progressMs ?? 0;
        if (bar.current) bar.current.style.transform = `scaleX(${value / duration})`;
        if (time.current) time.current.textContent = clock(value);
        lastDraw = now;
      }
      if (state === "playing") frame = requestAnimationFrame(draw);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      lastDraw = -Infinity;
      draw();
    };
    draw();
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [snapshot, duration, asOf, anchor, revision, state]);
  return (
    <div className="progress">
      <p className="sr-only">
        {labels[state]}. Snapshot position {clock(initial)} of {clock(duration)}. Visual
        progress is an estimate.
      </p>
      <div className="progress-track" aria-hidden="true">
        <span ref={bar} style={{ transform: `scaleX(${initial / duration})` }} />
      </div>
      <div className="progress-times" aria-hidden="true">
        <span ref={time}>{clock(initial)}</span>
        <span>{clock(duration)}</span>
      </div>
    </div>
  );
}

function RoomHeader({ demo }: { demo: Pack["demo"] }) {
  return (
    <header className="room-header">
      <a href="#now" className="wordmark" aria-label="PLAYHEAD, back to now section">
        <span aria-hidden="true" className="brand-mark">
          ◒
        </span>{" "}
        PLAYHEAD
      </a>
      <nav aria-label="Room sections">
        <a href="#now">NOW</a>
        <a href="#past">PAST</a>
        <a href="#vault">VAULT</a>
        <a href="#about">ABOUT</a>
      </nav>
      <p className="demo-label">{demo.label}</p>
    </header>
  );
}

function TimeRail({
  year,
  firstYear,
  lastYear,
  onSelect,
}: {
  year: Selection;
  firstYear: number;
  lastYear: number;
  onSelect: (year: Selection) => void;
}) {
  return (
    <div className="time-rail">
      <div className="rail-label">
        <span className="eyebrow">MOVE THROUGH TIME</span>
        <strong>{year === null ? "Here, now." : year}</strong>
      </div>
      <div className="range-wrap">
        <input
          type="range"
          min={firstYear}
          max={lastYear}
          step="1"
          value={year ?? lastYear}
          aria-label="Explore year"
          aria-valuetext={`${year ?? lastYear} — recorded listening`}
          onChange={(event) => onSelect(Number(event.target.value))}
          onPointerUp={(event) => onSelect(Number(event.currentTarget.value))}
          onKeyDown={(event) => {
            // A native range emits no change if Home/End selects its current value.
            // NOW is a different mode even when the thumb already sits at lastYear.
            if (event.key === "Home" || event.key === "End") {
              event.preventDefault();
              onSelect(event.key === "Home" ? firstYear : lastYear);
            }
          }}
        />
        <div className="range-years" aria-hidden="true">
          <span>{firstYear}</span>
          <span>{lastYear}</span>
        </div>
      </div>
      <button
        className={`now-button ${year === null ? "selected" : ""}`}
        aria-pressed={year === null}
        onClick={() => onSelect(null)}
      >
        NOW <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}

function Dialog({
  children,
  onClose,
  title,
  immersive,
  opener,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
  immersive?: boolean;
  opener: HTMLElement;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      // The listening opener can disappear when its snapshot becomes stale.
      const target = opener.isConnected ? opener : document.getElementById("room-title");
      target?.focus({ preventScroll: true });
    };
  }, [opener]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={immersive ? "room-dialog immersive" : "room-dialog"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-top">
        <span className="eyebrow">
          {immersive ? "LISTENING VIEW · DEMO" : "FROM THE COLLECTION · DEMO"}
        </span>
        <button autoFocus onClick={onClose} aria-label="Close dialog">
          Close <span aria-hidden="true">×</span>
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function RecordRoom({ pack }: { pack: Pack }) {
  const [year, setYear] = useState<Selection>(null);
  const [scenarioId, setScenarioId] = useState("demo-playing");
  const [revision, setRevision] = useState(0);
  const [elapsed, setElapsed] = useState({ revision: 0, ms: 0 });
  const [overlay, setOverlay] = useState<Overlay>(null);
  const anchor = useRef<Anchor>(null);
  const snapshot = pack.scenarios.find((s) => s.id === scenarioId)!;
  const tracks = new Map(pack.tracks.map((t) => [t.id, t]));
  const currentTrack = snapshot.trackId ? tracks.get(snapshot.trackId) : undefined;
  const presence = presenceAt(
    snapshot,
    currentTrack?.durationMs ?? 0,
    elapsed.revision === revision ? elapsed.ms : 0,
    pack.demo.asOf,
  );
  useEffect(() => {
    const at = performance.now();
    anchor.current = { revision, at };
    const remaining = snapshot.observedAt
      ? Math.max(
          0,
          30_000 - (Date.parse(pack.demo.asOf) - Date.parse(snapshot.observedAt)),
        )
      : 0;
    const update = () => setElapsed({ revision, ms: performance.now() - at });
    const timer = remaining > 0 ? window.setTimeout(update, remaining) : undefined;
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [snapshot, revision, pack.demo.asOf]);

  const plays = recentPlays(pack.plays, year);
  const saved = savedSelection(pack.saved, year);
  const heroTrack =
    year === null ? currentTrack : plays[0] ? tracks.get(plays[0].trackId) : undefined;
  const canListen =
    year === null && (presence.state === "playing" || presence.state === "paused");
  const returned =
    year === null && presence.state === "playing" && currentTrack
      ? returnedPlay(pack.plays, currentTrack.id, pack.demo.asOf)
      : null;
  const repeat = year === null ? repeatPlays(pack.plays, pack.demo.asOf) : [];
  const selectYear = (next: Selection) => {
    setOverlay(null);
    setYear(next);
  };
  const selectScenario = (id: string) => {
    setOverlay(null);
    setScenarioId(id);
    setRevision((n) => n + 1);
  };
  const openRecord = (track: Track, opener: HTMLElement, cited?: string) =>
    setOverlay({ kind: "record", track, cited, opener });
  const progressProps = {
    snapshot,
    asOf: pack.demo.asOf,
    anchor,
    revision,
    state: presence.state,
  };

  return (
    <>
      <a className="skip-link" href="#now">
        Skip to the record room
      </a>
      <div className="room-shell">
        <RoomHeader demo={pack.demo} />
        <main>
          <section id="now" className="presence-section" aria-labelledby="room-title">
            <div className="room-intro">
              <div>
                <p className="eyebrow">A PERSONAL RECORD ROOM</p>
                <h1 id="room-title" tabIndex={-1}>
                  {pack.demo.persona}
                  <span className="muted">’s room.</span>
                </h1>
              </div>
              <p>
                A little of who we are.
                <br />
                In what we keep coming back to.
              </p>
            </div>
            <div
              className="presence-hero"
              data-state={year === null ? presence.state : "historical"}
            >
              {heroTrack ? (
                <>
                  <div className="hero-cover">
                    {canListen ? (
                      <button
                        className="art-button"
                        aria-label={`Open listening view: ${heroTrack.title}`}
                        onClick={(event) =>
                          setOverlay({ kind: "listening", opener: event.currentTarget })
                        }
                      >
                        <Artwork key={heroTrack.id} track={heroTrack} priority />
                      </button>
                    ) : (
                      <Artwork key={heroTrack.id} track={heroTrack} priority />
                    )}
                  </div>
                  <div className="hero-copy">
                    <p className="eyebrow presence-label" role="status">
                      <span className="presence-dot" aria-hidden="true" />
                      {year === null ? labels[presence.state] : `From ${year}`}
                    </p>
                    <h2>{heroTrack.title}</h2>
                    <p className="hero-artist">{heroTrack.artist}</p>
                    <p className="muted">{heroTrack.album}</p>
                    {year === null && (
                      <Progress {...progressProps} duration={heroTrack.durationMs} />
                    )}
                    {year !== null && (
                      <p className="coverage">
                        {dateLabel(plays[0].playedAt)} · Partial sample history
                      </p>
                    )}
                    <div className="hero-actions">
                      <button
                        className="text-button"
                        onClick={(event) => openRecord(heroTrack, event.currentTarget)}
                      >
                        Inside this record <span aria-hidden="true">↗</span>
                      </button>
                      {canListen && (
                        <button
                          className="text-button"
                          onClick={(event) =>
                            setOverlay({ kind: "listening", opener: event.currentTarget })
                          }
                        >
                          Listening view <span aria-hidden="true">↗</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="neutral-cover" aria-hidden="true">
                    <span>◒</span>
                  </div>
                  <div className="hero-copy">
                    <p className="eyebrow">
                      {year === null ? "PRESENCE" : `PAST / ${year}`}
                    </p>
                    <h2 className="empty-title" role="status">
                      {year === null
                        ? labels[presence.state]
                        : `No recorded listening for ${year} in this demo`}
                    </h2>
                    <p className="muted">
                      {year === null
                        ? "The room is still here. Explore the records below."
                        : "A gap in the record, not a claim of silence. Partial sample history."}
                    </p>
                    {presence.state === "error" && year === null && (
                      <button
                        className="text-button"
                        onClick={() => selectScenario("demo-playing")}
                      >
                        Retry demo ↗
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
          <TimeRail
            year={year}
            firstYear={Number(pack.coverage.start.slice(0, 4))}
            lastYear={Number(pack.demo.asOf.slice(0, 4))}
            onSelect={selectYear}
          />
          <p className="sr-only" role="status">
            {year === null
              ? "NOW — latest sample listening"
              : `${year} — recorded listening. Partial sample history.`}
          </p>
          <section id="past" className="past-section" aria-labelledby="past-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">THE LISTENING THREAD</p>
                <h2 id="past-title">
                  {year === null ? "A little further back." : `${year}, in records.`}
                </h2>
              </div>
              <p className="muted">
                {year === null
                  ? "Last 12 recorded listens"
                  : "Recorded listens in this year"}
                <br />
                Partial sample history · UTC
              </p>
            </div>
            <div className="past-grid">
              <div className="listening-trail">
                {plays.length === 0 && (
                  <p className="empty-note">
                    No recorded listening for {year} in this demo.
                  </p>
                )}
                {plays.map((play, index) => {
                  const track = tracks.get(play.trackId)!;
                  const newDay =
                    index === 0 ||
                    play.playedAt.slice(0, 10) !== plays[index - 1].playedAt.slice(0, 10);
                  return (
                    <div key={play.id}>
                      {newDay && (
                        <h3 className="day-divider">
                          {dayLabel(play.playedAt, pack.demo.asOf)}
                          <span>{dateLabel(play.playedAt)}</span>
                        </h3>
                      )}
                      <button
                        className="trail-record"
                        data-play-id={play.id}
                        onClick={(event) => openRecord(track, event.currentTarget)}
                        aria-label={`View ${track.title}, ${track.artist}, ${play.playedAt.slice(11, 16)} UTC`}
                      >
                        <Artwork track={track} />
                        <span className="track-caption">
                          <strong>{track.title}</strong>
                          <span>{track.artist}</span>
                        </span>
                        <time dateTime={play.playedAt}>
                          {play.playedAt.slice(11, 16)}
                        </time>
                        <span className="record-arrow" aria-hidden="true">
                          ↗
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
              <aside className="memory-aside" aria-label="Memories from the sample">
                {returned && currentTrack && (
                  <section className="returned">
                    <p className="eyebrow">RETURNED</p>
                    <button
                      className="art-button"
                      aria-label={`View returned record: ${currentTrack.title}`}
                      onClick={(event) =>
                        openRecord(
                          currentTrack,
                          event.currentTarget,
                          returned.previous.id,
                        )
                      }
                    >
                      <Artwork track={currentTrack} />
                    </button>
                    <h3>{currentTrack.title}</h3>
                    <p className="return-number">
                      {returned.gapDays}
                      <span>
                        days between these recorded
                        <br />
                        observations (demo)
                      </span>
                    </p>
                    <button
                      className="text-button"
                      onClick={(event) =>
                        openRecord(
                          currentTrack,
                          event.currentTarget,
                          returned.previous.id,
                        )
                      }
                    >
                      Previous recorded listen:
                      <br />
                      {dateLabel(returned.previous.playedAt)} ↗
                    </button>
                    <p className="coverage">
                      Partial sample history. Other listens may be missing.
                    </p>
                  </section>
                )}
                {repeat.length > 0 && (
                  <section className="repeat">
                    <p className="eyebrow">ON REPEAT IN THE SAMPLE</p>
                    <p className="coverage">Recorded listens, last 7 days</p>
                    {repeat.map(({ trackId, count }) => {
                      const track = tracks.get(trackId)!;
                      return (
                        <button
                          key={trackId}
                          onClick={(event) => openRecord(track, event.currentTarget)}
                          className="repeat-record"
                        >
                          <Artwork track={track} />
                          <span>
                            <strong>{track.title}</strong>
                            <small>{track.artist}</small>
                          </span>
                          <span className="repeat-count">
                            {count}
                            <span className="sr-only"> recorded listens</span>
                          </span>
                        </button>
                      );
                    })}
                  </section>
                )}
                {year !== null && (
                  <p className="era-note">
                    Some years leave a few records.
                    <br />
                    Some leave a gap.
                    <br />
                    <span className="muted">
                      This sample only tells part of the story.
                    </span>
                  </p>
                )}
              </aside>
            </div>
          </section>
          <section id="vault" className="vault-section" aria-labelledby="vault-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">DELIBERATELY KEPT</p>
                <h2 id="vault-title">
                  The Vault <span className="vault-count">{saved.length}</span>
                </h2>
              </div>
              <p className="muted">
                {year === null
                  ? "The records that stayed."
                  : `Saved by ${year} — demo selection`}
                <br />A fictional collection.
              </p>
            </div>
            <div className="vault-wall">
              {saved.map((item) => {
                const track = tracks.get(item.trackId)!;
                return (
                  <button
                    key={item.trackId}
                    className="vault-record"
                    onClick={(event) => openRecord(track, event.currentTarget)}
                    aria-label={`View saved record: ${track.title}, ${track.artist}`}
                  >
                    <Artwork track={track} />
                    <strong>{track.title}</strong>
                    <span>{track.artist}</span>
                  </button>
                );
              })}
            </div>
            {saved.length === 0 && (
              <p className="empty-note">No saved records in this selection.</p>
            )}
          </section>
          <section id="about" className="about-section" aria-labelledby="about-title">
            <div>
              <p className="eyebrow">PRESENCE. MEMORY. IDENTITY.</p>
              <h2 id="about-title">
                More than a playlist.
                <br />A place to return to.
              </h2>
              <p>
                PLAYHEAD is a living record of a person through music. A room for the
                records, the returns, and the little notes that give them meaning.
              </p>
              <p className="coverage">
                {pack.demo.label}. Original synthetic artwork. No account connected; no
                audio plays. Sample dates are in UTC, through {dateLabel(pack.demo.asOf)}.
              </p>
            </div>
            <details className="preview-states">
              <summary>Preview states</summary>
              <p className="coverage">
                Explore how this fictional room responds. These controls affect only this
                demo.
              </p>
              <label htmlFor="scenario">Presence in demo</label>
              <select
                id="scenario"
                value={scenarioId}
                onChange={(event) => selectScenario(event.target.value)}
              >
                {pack.scenarios.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.state}
                  </option>
                ))}
              </select>
              <button className="text-button" onClick={() => selectScenario(scenarioId)}>
                Restart selected demo ↗
              </button>
              <p className="coverage">
                Snapshots become stale after 30 seconds. Return to NOW to see the selected
                presence state.
              </p>
            </details>
          </section>
        </main>
        <footer>
          <span className="wordmark">◒ PLAYHEAD</span>
          <p>Your relationship with music.</p>
          <a href="#now">Back to the room ↑</a>
        </footer>
      </div>
      {overlay?.kind === "record" && (
        <Dialog
          opener={overlay.opener}
          title={`Record details: ${overlay.track.title}`}
          onClose={() => setOverlay(null)}
        >
          <RecordDetail pack={pack} track={overlay.track} cited={overlay.cited} />
        </Dialog>
      )}
      {overlay?.kind === "listening" && currentTrack && (
        <Dialog
          immersive
          opener={overlay.opener}
          title="Listening view"
          onClose={() => setOverlay(null)}
        >
          <div className="listening-view">
            <p className="demo-label">{pack.demo.label}</p>
            <Artwork track={currentTrack} priority />
            <h2>{currentTrack.title}</h2>
            <p className="hero-artist">{currentTrack.artist}</p>
            <p className="eyebrow" role="status">
              {labels[presence.state]}
            </p>
            <Progress {...progressProps} duration={currentTrack.durationMs} />
          </div>
        </Dialog>
      )}
    </>
  );
}

function RecordDetail({
  pack,
  track,
  cited,
}: {
  pack: Pack;
  track: Track;
  cited?: string;
}) {
  const saved = pack.saved.find((s) => s.trackId === track.id);
  const last = recentPlays(
    pack.plays.filter((p) => p.trackId === track.id),
    null,
  )[0];
  const note = pack.notes.find((n) => n.trackId === track.id);
  const previous = cited ? pack.plays.find((p) => p.id === cited) : null;
  return (
    <div className="record-detail">
      <Artwork track={track} priority />
      <div>
        <h2>{track.title}</h2>
        <p className="hero-artist">{track.artist}</p>
        <p className="muted">{track.album}</p>
        <dl>
          <dt>Saved in demo</dt>
          <dd>{saved ? dateLabel(saved.savedAt) : "Not saved in this demo"}</dd>
          <dt>Last recorded listen in demo</dt>
          <dd>
            {last
              ? `${dateLabel(last.playedAt)} · ${last.playedAt.slice(11, 16)} UTC`
              : "No recorded listen in this demo"}
          </dd>
          {previous && (
            <>
              <dt>Previous recorded listen — RETURNED reference</dt>
              <dd>
                {dateLabel(previous.playedAt)} · {previous.playedAt.slice(11, 16)} UTC
                <br />
                <small>Record {previous.id} · Partial sample history</small>
              </dd>
            </>
          )}
        </dl>
        {note && (
          <blockquote>
            {note.text}
            <cite>{dateLabel(note.writtenAt)} · Fictional note</cite>
          </blockquote>
        )}
        <p className="coverage">Provider link unavailable in demo</p>
      </div>
    </div>
  );
}
