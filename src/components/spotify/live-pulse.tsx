"use client";

import { useEffect, useState } from "react";
import type { LivePresence } from "@/lib/spotify/presence";
import { remainingPlayback } from "@/lib/spotify/pulse";
import { clock } from "@/lib/demo/room";

/** Mount per observed snapshot so the signal describes receipt, never an audio beat. */
export function LivePulse({ snapshot }: { snapshot: LivePresence }) {
  const [age, setAge] = useState(0);
  useEffect(() => {
    const update = () => setAge(Math.max(0, Date.now() - snapshot.observedAt));
    update();
    const timer = setInterval(() => {
      if (!document.hidden) update();
    }, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [snapshot.observedAt]);
  const remaining = remainingPlayback(snapshot, age);
  return (
    <aside
      className="live-pulse"
      aria-label="Live playback pulse"
      data-active={remaining !== null && snapshot.state === "playing"}
    >
      <div className="pulse-heading">
        <span className="pulse-signal" aria-hidden="true" />
        <span>PULSE</span>
      </div>
      <p className="pulse-caption">
        {remaining === null
          ? "Waiting for a fresh moment"
          : snapshot.state === "paused"
            ? "Paused in this moment"
            : "In this moment"}
      </p>
      <p
        className="pulse-value"
        aria-label={
          remaining === null
            ? "Remaining time unavailable"
            : `Estimated ${clock(remaining)} remaining in this track`
        }
      >
        {remaining === null ? "—" : clock(remaining)}
      </p>
      <p className="pulse-unit">
        {remaining === null ? "The room will catch up." : "remaining in this track"}
      </p>
      <div className="pulse-context">
        <span>WITH</span>
        {snapshot.track && remaining !== null ? (
          <a
            title={snapshot.track.artist}
            href={snapshot.track.url}
            target="_blank"
            rel="noreferrer"
          >
            {snapshot.track.artist}
          </a>
        ) : (
          <p>No current track to show.</p>
        )}
        <p>One record. Right here, right now.</p>
      </div>
    </aside>
  );
}
