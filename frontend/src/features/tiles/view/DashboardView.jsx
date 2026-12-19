import { useDragContext } from "@/contexts/DragContext";
import {
  BLANK_TILE_PALETTE,
  DEFAULT_TILE_EMOJI,
  DEFAULT_TILE_PINNED,
} from "@/shared/constants/tileSizes";
import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useUiStore } from "../../../stores/uiStore";
import { useAttentionSummary } from "../../attention/useAttentionSummary";
import { CommandPalette } from "../../command-palette/CommandPalette";
import { CreateTileModal } from "../../modals/CreateTileModal";
import { FABToolbox } from "../../modals/FABToolbox";
import { PlacementBanner } from "../../modals/PlacementBanner";
import { TileExpandedOverlay } from "../../modals/TileExpandedOverlay";
import { StickyTopBar } from "../../navigation/StickyTopBar";
import { SandboxView } from "../../sandbox/SandboxView";
import { useSandboxViewModel } from "../../sandbox/viewmodel/useSandboxViewModel";
import { useCreateWidget } from "../../widgets/model/widget.queries";
import { collectAllTags } from "../model/tile.selectors";
import { useSandboxDragDropViewModel } from "../viewmodel/useSandboxDragDropViewModel";
import { useTilesViewModel } from "../viewmodel/useTilesViewModel";
import { AddTileCard } from "./AddTileCard";
import { BentoTile } from "./BentoTile";
import styles from "./DashboardView.module.css";
import sandboxButtonStyles from "../../sandbox/SandboxFloatingButton.module.css";

function SandboxFloatingButton({ itemCount }) {
  const isSandboxOpen = useUiStore((s) => s.isSandboxOpen);
  const setIsSandboxOpen = useUiStore((s) => s.setIsSandboxOpen);

  return (
    <div className={sandboxButtonStyles.wrapper}>
      <button
        type="button"
        className={`${sandboxButtonStyles.button} ${isSandboxOpen ? sandboxButtonStyles.buttonOpen : ""}`}
        aria-label={isSandboxOpen ? "Close sandbox drawer" : "Open sandbox drawer"}
        aria-expanded={isSandboxOpen}
        onClick={() => setIsSandboxOpen(!isSandboxOpen)}
      >
        <span className={sandboxButtonStyles.icon}>◈</span>
        {itemCount > 0 && (
          <span className={sandboxButtonStyles.badge}>{itemCount}</span>
        )}
      </button>
    </div>
  );
}

function DashboardView() {
  const createWidgetMutation = useCreateWidget();

  const {
    tiles,
    layout,
    isLoading,
    containerRef,
    createTile,
    updateTile,
    updateWidget,
    deleteTile,
    expandedTileId,
    setExpandedTileId,
  } = useTilesViewModel();

  const { items: sandboxItems, addItem, removeItem } = useSandboxViewModel();
  const [isCreateTileOpen, setIsCreateTileOpen] = useState(false);
  const sandboxHighlightTileId = useUiStore((s) => s.sandboxHighlightTileId);
  const setSandboxHighlightTileId = useUiStore(
    (s) => s.setSandboxHighlightTileId,
  );
  const { isDragging } = useDragContext();

  const expandedTile = useMemo(
    () => tiles.find((tile) => tile.id === expandedTileId) ?? null,
    [tiles, expandedTileId],
  );
  const availableTags = useMemo(() => collectAllTags(tiles), [tiles]);
  const { taskCount, eventCount, items } = useAttentionSummary({ tiles });
  const [isTodaySummaryOpen, setIsTodaySummaryOpen] = useState(false);

  const gridHeight = layout.get("__height__")?.height ?? 0;

  const tileEntries = useMemo(() => {
    const entries = [];
    for (const tile of tiles) {
      const rect = layout.get(tile.id);
      if (rect) entries.push({ tile, rect });
    }
    return entries;
  }, [tiles, layout]);

  const addTileRect = layout.get("add_tile");
  const { handleDropItem, handleDragEnterTile, handleDragLeaveTile } =
    useSandboxDragDropViewModel({ tiles });

  // Clear highlight when dragging stops globally
  useEffect(() => {
    if (!isDragging) {
      setSandboxHighlightTileId(null);
    }
  }, [isDragging, setSandboxHighlightTileId]);

  const handleCreateBlankTile = useCallback(async () => {
    const color = BLANK_TILE_PALETTE[tiles.length % BLANK_TILE_PALETTE.length];
    await createTile({
      title: "Untitled",
      emoji: DEFAULT_TILE_EMOJI,
      color,
      tags: [],
      pinned: DEFAULT_TILE_PINNED,
      w: 1,
      h: 1,
    });
  }, [createTile, tiles.length]);

  const handleDropWidgetType = useCallback(
    async (widgetType, tileId) => {
      if (!widgetType || !tileId) return;
      const widgetMeta = WIDGET_REGISTRY[widgetType];
      try {
        await createWidgetMutation.mutateAsync({
          tileId,
          widget: {
            type: widgetType,
            title: widgetMeta?.label || "New Widget",
          },
        });
      } catch (error) {
        // Log silently; in a real app you'd show a toast.
        console.error("Failed to create widget:", error);
      } finally {
        setSandboxHighlightTileId(null);
      }
    },
    [createWidgetMutation, setSandboxHighlightTileId],
  );

  return (
    <div className={styles.dashboardShell}>
      <PlacementBanner />
      <StickyTopBar tiles={tiles} />
      <div className={styles.summaryStrip}>
        <button
          type="button"
          className={styles.summaryButton}
          onClick={() => setIsTodaySummaryOpen((value) => !value)}
          aria-label="Open Today overview"
        >
          {taskCount} tasks due today · {eventCount} events today
        </button>
        <AnimatePresence>
          {isTodaySummaryOpen && (
            <motion.div
              className={styles.summaryPopover}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {items.length === 0 ? (
                <p className={styles.summaryEmpty}>
                  Nothing is on deck for today.
                </p>
              ) : (
                <ul className={styles.summaryList}>
                  {items.map((item) => (
                    <li key={item.id} className={styles.summaryItem}>
                      <button
                        type="button"
                        className={styles.summaryItemButton}
                        onClick={() => {
                          if (item.tileId) {
                            setExpandedTileId(item.tileId);
                          }
                          setIsTodaySummaryOpen(false);
                        }}
                      >
                        <span className={styles.summaryKind}>
                          {item.kind === "task" ? "Task" : "Event"}
                        </span>
                        <span className={styles.summaryText}>{item.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <CommandPalette tiles={tiles} />
      <SandboxView
        items={sandboxItems}
        onAddItem={addItem}
        onRemoveItem={removeItem}
      />
      <div
        ref={containerRef}
        className={styles.grid}
        style={{ height: gridHeight || undefined }}
        data-testid="bento-grid"
      >
        {isLoading ? (
          <p>Loading…</p>
        ) : (
          <>
            {tiles.length === 0 && (
              <div className={styles.empty}>
                <p>No tiles yet. Click "Add tile" to get started.</p>
              </div>
            )}
            <AnimatePresence>
              {tileEntries.map(({ tile, rect }) => (
                <BentoTile
                  key={tile.id}
                  tile={tile}
                  rect={rect}
                  onUpdate={(updates) => updateTile(tile.id, updates)}
                  onUpdateWidget={updateWidget}
                  onDelete={() => deleteTile(tile.id)}
                  onExpand={() => setExpandedTileId(tile.id)}
                  onDropItem={handleDropItem}
                  onDropWidgetType={handleDropWidgetType}
                  isDropTarget={sandboxHighlightTileId === tile.id}
                  onDragEnter={() => handleDragEnterTile(tile.id)}
                  onDragLeave={handleDragLeaveTile}
                />
              ))}
            </AnimatePresence>
            {addTileRect && (
              <AddTileCard
                rect={addTileRect}
                onCreate={() => setIsCreateTileOpen(true)}
              />
            )}
          </>
        )}
      </div>

      <CreateTileModal
        open={isCreateTileOpen}
        onClose={() => setIsCreateTileOpen(false)}
        onSubmit={createTile}
        availableTags={availableTags}
      />

      <TileExpandedOverlay
        tile={expandedTile}
        availableTags={availableTags}
        onClose={() => setExpandedTileId(null)}
      />

      <SandboxFloatingButton itemCount={sandboxItems.length} />
      <FABToolbox onCreateBlankTile={handleCreateBlankTile} />
    </div>
  );
}

export { DashboardView };
