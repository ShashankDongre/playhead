import type { CollectionPage } from "./collection";

type SavedItems = CollectionPage["items"];
export type VaultGroup = {
  key: string;
  title: string;
  subtitle: string;
  items: SavedItems;
};

/** Exact display credits only: never infer genres or split artist names on commas. */
export function groupSaved(items: SavedItems, by: "artists" | "albums"): VaultGroup[] {
  const groups = new Map<string, VaultGroup>();
  for (const item of items) {
    const { artist, album } = item.track;
    const key = JSON.stringify(by === "artists" ? [artist] : [artist, album]);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        title: by === "artists" ? artist : album,
        subtitle: by === "artists" ? "Browse saved songs" : artist,
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}

export type VaultSort = "saved" | "artist" | "album";
const alphabet = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function sortSaved(items: SavedItems, by: VaultSort): SavedItems {
  return [...items].sort((a, b) => {
    if (by === "saved") return Date.parse(b.at) - Date.parse(a.at);
    const primary = alphabet.compare(a.track[by], b.track[by]);
    if (primary) return primary;
    const secondary = by === "album" ? "artist" : "album";
    return (
      alphabet.compare(a.track[secondary], b.track[secondary]) ||
      alphabet.compare(a.track.title, b.track.title)
    );
  });
}

export function sortGroups(groups: VaultGroup[]): VaultGroup[] {
  return [...groups].sort(
    (a, b) =>
      alphabet.compare(a.title, b.title) || alphabet.compare(a.subtitle, b.subtitle),
  );
}

/** A manual selection, never a conclusion drawn from listening observations. */
export function toggleRepeat(picks: ReadonlySet<string>, url: string): Set<string> {
  const next = new Set(picks);
  if (next.has(url)) next.delete(url);
  else next.add(url);
  return next;
}

export function repeatPicks(items: SavedItems, picks: ReadonlySet<string>): SavedItems {
  return items.filter((item) => picks.has(item.track.url));
}
