import { useUiStore } from "@/stores/uiStore";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import styles from "./CommandPalette.module.css";

function fuzzyMatch(label, query) {
  if (!query) return true;

  const normalizedLabel = label.toLowerCase();
  const normalizedQuery = query.toLowerCase().trim();

  if (!normalizedQuery) return true;
  if (normalizedLabel.includes(normalizedQuery)) return true;

  let cursor = 0;
  for (const char of normalizedLabel) {
    if (char === normalizedQuery[cursor]) {
      cursor += 1;
      if (cursor === normalizedQuery.length) return true;
    }
  }

  return false;
}

function CommandPalette({ tiles = [] }) {
  const [query, setQuery] = useState("");

  const isOpen = useUiStore((s) => s.isCommandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setActiveLens = useUiStore((s) => s.setActiveLens);
  const toggleLens = useUiStore((s) => s.toggleLens);

  const dynamicTags = useMemo(() => {
    const uniqueTags = new Set();
    for (const tile of tiles) {
      for (const tag of tile.tags ?? []) {
        const normalized = String(tag ?? "").trim();
        if (normalized) uniqueTags.add(normalized);
      }
    }
    return [...uniqueTags].sort((a, b) => a.localeCompare(b));
  }, [tiles]);

  const commands = useMemo(() => {
    const base = [
      {
        id: "clear_filters",
        label: "Clear Filters",
        run: () => {
          setActiveLens([]);
          setOpen(false);
        },
      },
    ];

    const lensCommands = dynamicTags.map((tag) => ({
      id: `filter_${tag}`,
      label: `Filter: ${tag}`,
      run: () => {
        toggleLens(tag);
        setOpen(false);
      },
    }));

    return [...base, ...lensCommands];
  }, [dynamicTags, setActiveLens, setOpen, toggleLens]);

  const filteredCommands = useMemo(
    () => commands.filter((command) => fuzzyMatch(command.label, query)),
    [commands, query],
  );

  useEffect(() => {
    function onGlobalKeyDown(event) {
      const lowered = event.key.toLowerCase();
      const shortcutPressed =
        lowered === "k" && (event.metaKey || event.ctrlKey);

      if (shortcutPressed) {
        event.preventDefault();
        setOpen(true);
        return;
      }

      if (lowered === "escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
    }
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <motion.section
            className={styles.panel}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="Command Palette"
            aria-modal="true"
          >
            <div className={styles.searchRow}>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={styles.input}
                placeholder="Search commands"
                autoFocus
              />
              <kbd className={styles.kbd}>Esc</kbd>
            </div>
            <ul className={styles.list}>
              {filteredCommands.map((command) => (
                <li key={command.id}>
                  <button
                    type="button"
                    className={styles.commandButton}
                    onClick={command.run}
                  >
                    {command.label}
                  </button>
                </li>
              ))}
              {filteredCommands.length === 0 ? (
                <li className={styles.empty}>No matching commands</li>
              ) : null}
            </ul>
          </motion.section>
        </>
      ) : null}
    </AnimatePresence>
  );
}

export { CommandPalette };
