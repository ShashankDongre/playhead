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
