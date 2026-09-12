import type { LivePresence } from "@/lib/spotify/presence";

export function RoomAbout({
  hidden,
  state,
}: {
  hidden: boolean;
  state: LivePresence["state"] | "loading";
}) {
  const status =
    state === "loading"
      ? "Checking connection"
      : state === "unconfigured"
        ? "Setup needed"
        : state === "disconnected"
          ? "Not connected"
          : state === "quiet"
            ? "Quiet mode"
            : ["playing", "paused", "empty", "unsupported"].includes(state)
              ? "Spotify connected"
              : "Connection needs attention";
  return (
    <section className="room-about" hidden={hidden} aria-labelledby="about-title">
      <div className="about-intro">
        <span className="eyebrow">THE IDEA BEHIND PLAYHEAD</span>
        <h1 id="about-title">
          Your music.
          <br />A place of its own.
        </h1>
        <p>
          A room for the music you keep, the moments you return to, and the artwork that
          says it all.
        </p>
      </div>
      <div className="about-pillars">
        <article>
          <span>01 / PRESENCE</span>
          <h2>Here, now.</h2>
          <p>
            Now follows your current track. Listen in Spotify; let the record fill this
            room.
          </p>
        </article>
        <article>
          <span>02 / MEMORY</span>
          <h2>Through time.</h2>
          <p>
            Journey follows the recent listening Spotify can provide. The story begins
            with what we can actually see.
          </p>
        </article>
        <article>
          <span>03 / IDENTITY</span>
          <h2>Deliberately kept.</h2>
          <p>
            Vault holds your saved songs. Browse the artists and albums, or pick a few for
            your own On repeat shelf.
          </p>
        </article>
      </div>
      <div className="about-session">
        <div>
          <span className="eyebrow">THIS ROOM</span>
          <h2>{status}</h2>
        </div>
        <p>
          Private on this computer. Nothing is published for visitors. Current playback
          and collection pages are temporary; this is not yet a permanent music archive.
        </p>
      </div>
      <div className="about-details">
        <details>
          <summary>What is available in my room?</summary>
          <p>
            <strong>Now:</strong> current track, cover, artist, album and playback
            position. <strong>Journey:</strong> a limited recent-listening window.{" "}
            <strong>Vault:</strong> saved songs in pages of up to 50, including their
            saved dates.
          </p>
          <p>
            Sorting and artist/album groups cover the loaded page. On repeat contains only
            songs you mark yourself; it does not report Spotify play counts. These picks
            clear when you leave Vault, refresh or change the loaded page, or its snapshot
            expires.
          </p>
          <p>
            Full-library browsing, durable history and a shareable room are future work.
            Genres and lifetime play counts are not available in the current connection.
          </p>
        </details>
        <details>
          <summary>Connection setup</summary>
          <ol>
            <li>
              Create an app in the{" "}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
              >
                Spotify developer dashboard
              </a>
              , select Web API and allowlist your account in User Management. The
              developer owner needs Premium.
            </li>
            <li>
              Register <code>http://127.0.0.1:3000/api/spotify/callback</code> as the
              redirect.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>. Set{" "}
              <code>PLAYHEAD_LOCAL_SPOTIFY=1</code> and <code>SPOTIFY_CLIENT_ID</code>. No
              Client Secret is needed.
            </li>
            <li>
              Start on <code>127.0.0.1:3000</code>. Use Now → Connect Spotify for
              playback; Journey or Vault → Connect collection adds recent listening and
              saved songs.
            </li>
          </ol>
          <p>
            Restarting the server or token expiry requires reconnection. The token is held
            in server memory for at most one hour.
          </p>
        </details>
        <details>
          <summary>Privacy and connection health</summary>
          <p>
            PLAYHEAD plays no audio, changes no Spotify playlists and sends no personal
            data to analytics or AI. It writes no listening data to disk. Quiet mode hides
            your presence and pauses data requests. Disconnect clears the connection and
            snapshots; access can also be removed in{" "}
            <a
              href="https://www.spotify.com/account/apps/"
              target="_blank"
              rel="noreferrer"
            >
              Spotify Apps
            </a>
            .
          </p>
          <p>
            Now checks no faster than every 15 seconds while playing, slower when paused
            or empty. Progress animates locally. Collection pages load on demand with
            caching and a shared request budget. Spotify rate-limit responses pause
            requests.
          </p>
          <p>
            Artwork loads directly from Spotify's CDN, which receives your IP address and
            may cache images in your browser. PLAYHEAD is an independent local companion,
            unaffiliated with Spotify. This pilot must stay on this computer; do not
            expose it through a public host or tunnel.
          </p>
        </details>
      </div>
      <a className="about-demo-link" href="/">
        Visit the fictional demo room ↗
      </a>
    </section>
  );
}
