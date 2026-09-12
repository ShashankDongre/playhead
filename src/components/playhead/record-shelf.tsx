"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Native scrolling stays available; arrows are a discoverable mouse alternative. */
export function RecordShelf({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const measure = () => {
    const node = ref.current;
    if (node)
      setEdges({
        start: node.scrollLeft < 2,
        end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 2,
      });
  };
  useEffect(() => {
    const node = ref.current!;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [children]);
  const move = (direction: number) => {
    const node = ref.current;
    if (node)
      node.scrollBy({
        left: direction * node.clientWidth * 0.8,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
  return (
    <div className="shelf-wrap">
      <div className="shelf-controls">
        <span className="coverage">
          Explore the covers <span aria-hidden="true">↔</span>
        </span>
        <div>
          <button
            className="icon-button"
            disabled={edges.start}
            aria-label={`Previous records: ${label}`}
            onClick={() => move(-1)}
          >
            ←
          </button>
          <button
            className="icon-button"
            disabled={edges.end}
            aria-label={`Next records: ${label}`}
            onClick={() => move(1)}
          >
            →
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="record-shelf"
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={measure}
      >
        {children}
      </div>
    </div>
  );
}
