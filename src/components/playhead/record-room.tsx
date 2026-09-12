"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import type fixture from "../../../contracts/p0/fixture-v0.1.json";
import { Artwork } from "./artwork";
import { Journey } from "./journey";
import { RecordShelf } from "./record-shelf";
import {
  clock,
  dateLabel,
  presenceAt,
  recentPlays,
  repeatPlays,
  returnedPlay,
  savedSelection,
  type Scenario,
  type Track,
} from "@/lib/demo/room";

type Pack = typeof fixture;
type RoomView = "now" | "journey" | "vault" | "about";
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
  const [view, setView] = useState<RoomView>("now");
  const [vaultMode, setVaultMode] = useState("kept");
  const scrollPositions = useRef<Record<string, number>>({});
  useLayoutEffect(() => {
    const panel = document.getElementById(view);
    if (panel) panel.scrollTop = scrollPositions.current[view] ?? 0;
  }, [view]);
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
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const ms = performance.now() - at;
      setElapsed({ revision, ms });
      // Browser timers can fire fractionally before the boundary. Re-arm once needed.
      clearTimeout(timer);
      if (remaining > ms) timer = setTimeout(update, Math.ceil(remaining - ms));
    };
    if (remaining > 0) timer = setTimeout(update, Math.ceil(remaining));
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [snapshot, revision, pack.demo.asOf]);
  const saved = savedSelection(pack.saved, null);
  const canListen = presence.state === "playing" || presence.state === "paused";
  const returned =
    presence.state === "playing" && currentTrack
      ? returnedPlay(pack.plays, currentTrack.id, pack.demo.asOf)
      : null;
  const repeat = repeatPlays(pack.plays, pack.demo.asOf);
  const selectView = (next: RoomView) => {
    scrollPositions.current[view] = document.getElementById(view)?.scrollTop ?? 0;
    setOverlay(null);
    setView(next);
    document
      .querySelector<HTMLButtonElement>(`nav [data-view="${next}"]`)
      ?.focus({ preventScroll: true });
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
      <a className="skip-link" href="#room-main">
        Skip to the record room
      </a>
      <div className="room-shell">
        <header className="room-header">
          <button
            className="wordmark"
            onClick={() => selectView("now")}
            aria-label="PLAYHEAD, back to Now"
          >
            <span className="brand-mark" aria-hidden="true">
              ◒
            </span>{" "}
            PLAYHEAD
          </button>
          <nav
            aria-label="Room views"
            style={
              {
                "--view-index": ["now", "journey", "vault", "about"].indexOf(view),
              } as CSSProperties
            }
            onKeyDown={(event) => {
              const views: RoomView[] = ["now", "journey", "vault", "about"];
              const index = views.indexOf(view);
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % 4
                  : event.key === "ArrowLeft"
                    ? (index + 3) % 4
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? 3
                        : -1;
              if (next >= 0) {
                event.preventDefault();
                selectView(views[next]);
              }
            }}
          >
            {(["now", "journey", "vault", "about"] as const).map((item) => (
              <button
                key={item}
                data-view={item}
                aria-current={view === item ? "page" : undefined}
                onClick={() => selectView(item)}
              >
                {item === "now" ? "Now" : item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </nav>
          <span className="persona-chip">
            <span aria-hidden="true">L</span>
            {pack.demo.persona}
          </span>
        </header>
        <main id="room-main" tabIndex={-1}>
          <section
            id="now"
            hidden={view !== "now"}
            className="now-panel"
            aria-labelledby="room-title"
          >
            <div className="scene-heading">
              <div>
                <p className="eyebrow">THE LISTENING ROOM</p>
                <h1 id="room-title" tabIndex={-1}>
                  {pack.demo.persona}
                </h1>
              </div>
              <button className="text-button" onClick={() => selectView("journey")}>
                Step into the past <span aria-hidden="true">↗</span>
              </button>
            </div>
            <div className="presence-hero" data-state={presence.state}>
              {currentTrack ? (
                <>
                  <div className="hero-cover">
                    {canListen ? (
                      <button
                        className="art-button"
                        aria-label={`Open listening view: ${currentTrack.title}`}
                        onClick={(event) =>
                          setOverlay({ kind: "listening", opener: event.currentTarget })
                        }
                      >
                        <Artwork key={currentTrack.id} track={currentTrack} priority />
                      </button>
                    ) : (
                      <Artwork key={currentTrack.id} track={currentTrack} priority />
                    )}
                  </div>
                  <div className="hero-copy">
                    <p className="eyebrow presence-label" role="status">
                      <span className="presence-dot" aria-hidden="true" />
                      {labels[presence.state]}
                    </p>
                    <h2>{currentTrack.title}</h2>
                    <p className="hero-artist">
                      {currentTrack.artist}{" "}
                      <span className="album-separator">· {currentTrack.album}</span>
                    </p>
                    <div className="hero-actions">
                      <button
                        className="pill-button"
                        onClick={(event) => openRecord(currentTrack, event.currentTarget)}
                      >
                        Inside this record ↗
                      </button>
                      {canListen && (
                        <button
                          className="text-button"
                          onClick={(event) =>
                            setOverlay({ kind: "listening", opener: event.currentTarget })
                          }
                        >
                          Focus view ⤢
                        </button>
                      )}
                    </div>
                  </div>
                  {returned && (
                    <button
                      className="returned-peek"
                      onClick={(event) =>
                        openRecord(
                          currentTrack,
                          event.currentTarget,
                          returned.previous.id,
                        )
                      }
                    >
                      <span className="eyebrow">RETURNED</span>
                      <strong>{returned.gapDays} days</strong>
                      <span>between recorded observations</span>
                      <small>
                        Previous recorded listen: {dateLabel(returned.previous.playedAt)}
                        <br />
                        Partial sample history · demo ↗
                      </small>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="neutral-cover" aria-hidden="true">
                    <span>◒</span>
                  </div>
                  <div className="hero-copy">
                    <h2 className="empty-title" role="status">
                      {labels[presence.state]}
                    </h2>
                    <p className="muted">A quiet moment. The collection is still here.</p>
                    <button className="pill-button" onClick={() => selectView("vault")}>
                      Enter the Vault →
                    </button>
                    {presence.state === "error" && (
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
            <div className="scene-bottom">
              <span>Presence. Memory. Identity.</span>
              <button className="text-button" onClick={() => selectView("vault")}>
                The Vault <span className="count-chip">{saved.length}</span> →
              </button>
            </div>
          </section>
          <section
            id="journey"
            className="browse-panel"
            hidden={view !== "journey"}
            aria-labelledby="journey-title"
          >
            <Journey
              plays={pack.plays}
              tracks={tracks}
              start={pack.coverage.start}
              asOf={pack.demo.asOf}
              onOpen={openRecord}
            />
          </section>
          <section
            id="vault"
            className="browse-panel"
            hidden={view !== "vault"}
            aria-labelledby="vault-title"
          >
            <div className="view-heading">
              <div>
                <p className="eyebrow">DELIBERATELY KEPT</p>
                <h1 id="vault-title">
                  The Vault<span className="vault-count">{saved.length}</span>
                </h1>
              </div>
              <p className="muted">The records that stayed.</p>
            </div>
            <div className="vault-switch segmented" aria-label="Vault collection">
              <button
                aria-pressed={vaultMode === "kept"}
                onClick={() => setVaultMode("kept")}
              >
                Kept records
              </button>
              <button
                aria-pressed={vaultMode === "repeat"}
                onClick={() => setVaultMode("repeat")}
              >
                On repeat
              </button>
            </div>
            <div hidden={vaultMode !== "kept"}>
              <RecordShelf label="Saved records">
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
                      <span className="card-artist">{track.artist}</span>
                      <span className="card-album">Kept {dateLabel(item.savedAt)}</span>
                    </button>
                  );
                })}
              </RecordShelf>
            </div>
            <section
              hidden={vaultMode !== "repeat"}
              className="repeat-section"
              aria-labelledby="repeat-title"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">ON REPEAT IN THE SAMPLE</p>
                  <h2 id="repeat-title">A few familiar faces.</h2>
                </div>
                <p className="coverage">Recorded listens, last 7 days</p>
              </div>
              <RecordShelf label="On repeat">
                {repeat.map(({ trackId, count }) => {
                  const track = tracks.get(trackId)!;
                  return (
                    <button
                      className="repeat-record"
                      key={trackId}
                      onClick={(event) => openRecord(track, event.currentTarget)}
                    >
                      <Artwork track={track} />
                      <strong>{track.title}</strong>
                      <span className="card-artist">{track.artist}</span>
                      <span className="card-album">{count} recorded listens · demo</span>
                    </button>
                  );
                })}
              </RecordShelf>
            </section>
          </section>
          <section
            id="about"
            className="browse-panel about-panel"
            hidden={view !== "about"}
            aria-labelledby="about-title"
          >
            <div className="about-copy">
              <p className="eyebrow">PRESENCE. MEMORY. IDENTITY.</p>
              <h1 id="about-title">
                Your music.
                <br />A place of its own.
              </h1>
              <p>
                Not every record stays. Some pass through. Some become part of you. This
                is a room for the ones you keep, and a way to travel through the rest.
              </p>
              <p className="muted">
                PLAYHEAD is a living record of a person through music. The artwork, the
                returns, and your own notes tell the story.
              </p>
              <p className="coverage">
                {pack.demo.label}. Original synthetic artwork. No account connected; no
                audio plays. Partial sample history in UTC, through{" "}
                {dateLabel(pack.demo.asOf)}.
              </p>
            </div>
            <div className="preview-states">
              <a className="pill-button" href="/live">
                Try your Spotify →
              </a>
              <h2>Preview states</h2>
              <p className="coverage">
                Try the room's different moods. These controls affect only the fictional
                demo.
              </p>
              <label htmlFor="scenario">Presence in demo</label>
              <select
                id="scenario"
                value={scenarioId}
                onChange={(event) => selectScenario(event.currentTarget.value)}
              >
                {pack.scenarios.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.state}
                  </option>
                ))}
              </select>
              <button
                className="pill-button"
                onClick={() => {
                  selectScenario(scenarioId);
                  selectView("now");
                }}
              >
                Restart selected demo ↗
              </button>
              <p className="coverage">
                Snapshots become stale after 30 seconds. Restart to see the animation
                again.
              </p>
            </div>
          </section>
        </main>
        <footer
          className="presence-dock"
          aria-label="Current listening snapshot"
          data-state={presence.state}
        >
          <div className="dock-track">
            {currentTrack ? (
              <>
                <button
                  className="art-button"
                  onClick={(event) => openRecord(currentTrack, event.currentTarget)}
                  aria-label={`Current record details: ${currentTrack.title}`}
                >
                  <Artwork key={currentTrack.id} track={currentTrack} />
                </button>
                <span>
                  <strong>{currentTrack.title}</strong>
                  <small>{currentTrack.artist}</small>
                </span>
              </>
            ) : (
              <span className="muted">{labels[presence.state]}</span>
            )}
          </div>
          <div className="dock-progress">
            {currentTrack ? (
              <>
                <span className="dock-state">{labels[presence.state]}</span>
                <Progress {...progressProps} duration={currentTrack.durationMs} />
              </>
            ) : (
              <span className="coverage">Your relationship with music.</span>
            )}
          </div>
          <div className="dock-demo">
            <p className="demo-label">{pack.demo.label}</p>
            <span className="coverage">No audio · Original artwork</span>
          </div>
        </footer>
      </div>
      {overlay?.kind === "record" && (
        <Dialog
          opener={overlay.opener}
          title={`Record details: ${overlay.track.title}`}
          onClose={() => setOverlay(null)}
        >
          <p className="dialog-disclaimer demo-label">{pack.demo.label}</p>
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
