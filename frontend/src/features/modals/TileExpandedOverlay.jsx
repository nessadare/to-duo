import { EMPTY_TILE_EMOJI } from "@/shared/constants/tileSizes";
import { TagChip } from "@/shared/ui/TagChip";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { sortWidgets } from "../tiles/model/tile.selectors";
import { WidgetHeader } from "../tiles/view/WidgetHeader";
import { WidgetRenderer } from "../tiles/view/WidgetRenderer";
import { TileEditMenu } from "./TileEditMenu";
import styles from "./TileExpandedOverlay.module.css";
import { useTileExpandedOverlayViewModel } from "./useTileExpandedOverlayViewModel";

function withAlpha(color, alpha) {
  if (!color || typeof color !== "string") return color;
  if (color.startsWith("#") && color.length === 7) {
    return `${color}${alpha}`;
  }
  return color;
}

function WidgetCard({ widget, index, total, onMoveWidget, onUpdateWidget }) {
  return (
    <div className={styles.widgetCard}>
      <WidgetHeader
        widget={widget}
        variant="overlay"
        onUpdateWidget={onUpdateWidget}
        actions={
          <div className={styles.reorderControls}>
            <button
              type="button"
              className={styles.reorderButton}
              disabled={index === 0}
              aria-label="Move widget up"
              onClick={() => onMoveWidget(widget.id, -1)}
            >
              ▲
            </button>
            <button
              type="button"
              className={styles.reorderButton}
              disabled={index === total - 1}
              aria-label="Move widget down"
              onClick={() => onMoveWidget(widget.id, 1)}
            >
              ▼
            </button>
          </div>
        }
      />
      <WidgetRenderer
        widget={widget}
        readOnly={false}
        onUpdateWidget={onUpdateWidget}
        isExpanded={true}
      />
    </div>
  );
}

function TileExpandedOverlay({ tile, availableTags, onClose }) {
  // Always call hooks before any early return.
  const [showEditMenu, setShowEditMenu] = useState(false);
  const {
    handleTileUpdate,
    handleDeleteTile,
    handleMoveWidget,
    handleWidgetUpdate,
  } = useTileExpandedOverlayViewModel({
    tile: tile || { id: "", widgets: [] },
    onClose,
  });

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Now safe to return early if tile is falsy.
  if (!tile) return null;

  const tileColor = tile.color || "#2A2A2A";
  const widgets = sortWidgets(tile.widgets);

  return (
    <AnimatePresence>
      <>
        <motion.div
          className={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          onClick={onClose}
          data-testid="overlay-backdrop"
        />
        <motion.div
          className={styles.container}
          initial={{ opacity: 0, scale: 0.9, x: "-50%", y: "-50%" }}
          animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
          exit={{ opacity: 0, scale: 0.9, x: "-50%", y: "-50%" }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          style={{
            boxShadow: `0 40px 120px rgba(0,0,0,0.92), 0 0 0 1px ${withAlpha(tileColor, "18")}`,
          }}
          onClick={(event) => event.stopPropagation()}
          data-testid="tile-expanded-overlay"
        >
          {showEditMenu && (
            <TileEditMenu
              tile={tile}
              availableTags={availableTags}
              onClose={() => setShowEditMenu(false)}
              onUpdate={handleTileUpdate}
              onDelete={handleDeleteTile}
            />
          )}

          <div
            className={styles.topBar}
            style={{
              background: `linear-gradient(90deg, ${withAlpha(tileColor, "90")}, transparent)`,
            }}
          />

          <header className={styles.header}>
            <div
              className={styles.emojiBox}
              style={{
                background: withAlpha(tileColor, "18"),
                borderColor: withAlpha(tileColor, "30"),
              }}
            >
              {tile.emoji || EMPTY_TILE_EMOJI}
            </div>
            <div className={styles.titleSection}>
              <h2 className={styles.title}>{tile.title}</h2>
              <div className={styles.tagsContainer}>
                {(tile.tags ?? []).map((tag) => (
                  <TagChip key={tag} tag={tag} xs />
                ))}
              </div>
            </div>
            <div className={styles.actionButtons}>
              <button
                type="button"
                className={`${styles.actionButton} ${showEditMenu ? styles.actionButtonActive : ""}`}
                onClick={() => setShowEditMenu((value) => !value)}
              >
                <span>✎</span>
                <span>Edit</span>
              </button>
              <button
                type="button"
                className={`${styles.iconButton} ${tile.pinned ? styles.iconButtonActive : ""}`}
                aria-label={tile.pinned ? "Unpin tile" : "Pin tile"}
                onClick={() => handleTileUpdate({ pinned: !tile.pinned })}
              >
                {tile.pinned ? "◆" : "◇"}
              </button>
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Close overlay"
                onClick={onClose}
              >
                ✕
              </button>
            </div>
          </header>

          <div className={styles.content}>
            {widgets.length === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon}>⊕</span>
                <p className={styles.emptyText}>Drop widgets to begin</p>
              </div>
            ) : (
              widgets.map((widget, index) => (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  index={index}
                  total={widgets.length}
                  onMoveWidget={handleMoveWidget}
                  onUpdateWidget={handleWidgetUpdate}
                />
              ))
            )}
          </div>
        </motion.div>
      </>
    </AnimatePresence>
  );
}

export { TileExpandedOverlay };
