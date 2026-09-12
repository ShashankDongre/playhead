"use client";

import Image from "next/image";
import { useState } from "react";
import type { Track } from "@/lib/demo/room";

export function Artwork({
  track,
  priority = false,
}: {
  track: Track;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="artwork">
      {track.artworkKey && !failed ? (
        <Image
          src={`/artwork/${track.artworkKey}.svg`}
          alt=""
          width={600}
          height={600}
          sizes="(max-width: 600px) 350px, (max-width: 900px) 360px, 420px"
          loading={priority ? "eager" : "lazy"}
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="missing-art">
          <span aria-hidden="true">↗</span>
          <small>Artwork unavailable</small>
        </span>
      )}
    </span>
  );
}
