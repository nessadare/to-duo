import { TagChip } from "@/shared/ui/TagChip";
import { useUiStore } from "@/stores/uiStore";
import { useMemo } from "react";
import styles from "./LensesView.module.css";

const TODAY_LENS = "Today";

function LensesView({ tiles = [] }) {
  const activeLens = useUiStore((s) => s.activeLens);
  const toggleLens = useUiStore((s) => s.toggleLens);
  const setActiveLens = useUiStore((s) => s.setActiveLens);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const tags = useMemo(() => {
    const uniqueTags = new Set([TODAY_LENS]);
    for (const tile of tiles) {
      for (const tag of tile.tags ?? []) {
        const normalized = String(tag ?? "").trim();
        if (normalized) uniqueTags.add(normalized);
      }
    }
    return [...uniqueTags].sort((a, b) => a.localeCompare(b));
  }, [tiles]);

  return (
    <section className={styles.wrapper} aria-label="Lens filters">
      <div className={styles.leftGroup}>
        <span className={styles.label}>Lenses</span>
        <div className={styles.chips}>
          {tags.map((tag) => (
            <TagChip
              key={tag}
              tag={tag}
              active={activeLens.includes(tag)}
              onClick={() => toggleLens(tag)}
            />
          ))}
        </div>
      </div>
      <div className={styles.actions}>
        {activeLens.length > 0 ? (
          <button
            type="button"
            className={styles.clearButton}
            onClick={() => setActiveLens([])}
          >
            Clear Filters
          </button>
        ) : null}
        <button
          type="button"
          className={styles.paletteButton}
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open command palette"
        >
          Cmd/Ctrl + K
        </button>
      </div>
    </section>
  );
}

export { LensesView };
