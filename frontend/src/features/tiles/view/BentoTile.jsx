import { useDragContext } from "@/contexts/DragContext";
import { EMPTY_TILE_EMOJI } from "@/shared/constants/tileSizes";
import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { getFirstWidget } from "../model/tile.selectors";
import { buildSandboxMergePlan } from "../view/sandboxMerge";
import styles from "./BentoTile.module.css";
import { WidgetHeader } from "./WidgetHeader";
import { WidgetPicker } from "./WidgetPicker";
import { WidgetRenderer } from "./WidgetRenderer";

const transition = { type: "spring", stiffness: 300, damping: 30 };

function withAlpha(color, alpha) {
  if (!color || typeof color !== "string") return color;
  if (color.startsWith("#") && color.length === 7) {
    return `${color}${alpha}`;
  }
  return color;
}

function BentoTile({
  tile,
  rect,
  onExpand,
  onDropItem,
  onDropWidgetType,
  onUpdateWidget,
  isDropTarget = false,
  onDragEnter,
  onDragLeave,
}) {
  const { isDragging, dragType, dragData, hotTileId, setHotTileId, endDrag } =
    useDragContext();
  const [ripple, setRipple] = useState(false);
  const [picker, setPicker] = useState(null);

  // Clear hover highlight when dragging stops globally
  useEffect(() => {
    if (!isDragging) {
      setHotTileId(null);
    }
  }, [isDragging, setHotTileId]);

  const isCollapsed = rect.collapsed;
  const isHot = hotTileId === tile.id;
  const isActiveHover = isDragging && isHot;

  // Live preview of what a drop on THIS tile would actually do, computed
  // with the same buildSandboxMergePlan the real drop handler uses — so
  // hovering shows the truth, not a generic "you can drop here" signal.
  // dataTransfer.getData() isn't readable during dragover (browser
  // restriction), but DragContext's dragData already carries the real
  // item/type from the moment the drag started, so we can use that instead.
  let hoverPlan = null;
  if (isActiveHover) {
    if (dragType === "sandbox" && dragData) {
      const plan = buildSandboxMergePlan(dragData, tile.widgets ?? []);
      const mergeable = dragData.type !== "note";
      const matches =
        plan.targetType && mergeable
          ? (tile.widgets || []).filter((w) => w.type === plan.targetType)
          : [];
      hoverPlan = { targetType: plan.targetType, matches, mergeable };
    } else if (dragType === "widget" && typeof dragData === "string") {
      // Widgets dragged from the FAB toolbox always create a new widget —
      // there's no merge concept for that path — so matches stays empty.
      hoverPlan = { targetType: dragData, matches: [], mergeable: false };
    }
  }

  const hoverMeta = hoverPlan?.targetType
    ? WIDGET_REGISTRY[hoverPlan.targetType]
    : null;
  const hoverInvalid = Boolean(hoverPlan) && !hoverPlan.targetType;
  const hoverColor = hoverMeta?.color || null;

  function describeHoverPlan(plan, meta) {
    if (!plan) return null;
    if (!plan.targetType) return "Can't drop that here";
    const label = meta?.label || plan.targetType;
    if (!plan.mergeable || plan.matches.length === 0) {
      return `Add new ${label} widget`;
    }
    if (plan.matches.length === 1) {
      return `Add to "${plan.matches[0].title || label}"`;
    }
    return `Choose between ${plan.matches.length} ${label} widgets`;
  }

  const hoverText = describeHoverPlan(hoverPlan, hoverMeta);
  const showHot = isDropTarget || isActiveHover;

  // Border/glow tint for the active drop target — matches the widget-type
  // color language WidgetPicker already uses, instead of a flat gold
  // regardless of what's being dropped. Falls back to the default gold
  // dropTarget styling (from the CSS class) when there's nothing to tint.
  const dropHighlightStyle = (() => {
    if (!showHot) return undefined;
    if (hoverInvalid) {
      return {
        borderColor: "rgba(217, 91, 120, 0.7)",
        boxShadow:
          "0 0 0 1px rgba(217, 91, 120, 0.3), 0 0 12px rgba(217, 91, 120, 0.2), 0 16px 36px rgba(0, 0, 0, 0.24)",
      };
    }
    if (hoverColor) {
      return {
        borderColor: withAlpha(hoverColor, "b8"),
        boxShadow: `0 0 0 1px ${withAlpha(hoverColor, "4d")}, 0 0 12px ${withAlpha(hoverColor, "40")}, 0 16px 36px rgba(0, 0, 0, 0.24)`,
      };
    }
    return undefined;
  })();

  // Dashboard tiles are read-only; editing is reserved for expanded modal mode.
  const readOnly = true;
  const tags = tile.tags ?? [];
  const collapsedTags = tags.slice(0, 2);
  const tileColor = tile.color || "#2A2A2A";
  const firstWidget = getFirstWidget(tile);
  const widgetMeta = firstWidget ? WIDGET_REGISTRY[firstWidget.type] : null;
  const collapsedTitle =
    firstWidget?.title || widgetMeta?.label || tile.title || "Untitled";

  function handleDragOver(event) {
    const hasSandboxPayload = event.dataTransfer?.types?.includes(
      "application/tout-sandbox-item",
    );
    const hasWidgetPayload = event.dataTransfer?.types?.includes("widget-type");
    if (!hasSandboxPayload && !hasWidgetPayload) return;

    event.preventDefault();

    // Signal invalid drops via the cursor too, not just after-the-fact —
    // dragData (from context) tells us the real item even though
    // dataTransfer itself won't expose it until drop.
    let dropEffect = "copy";
    if (dragType === "sandbox" && dragData) {
      const plan = buildSandboxMergePlan(dragData, tile.widgets ?? []);
      if (!plan.targetType) dropEffect = "none";
    }
    event.dataTransfer.dropEffect = dropEffect;

    if (hotTileId !== tile.id) {
      setHotTileId(tile.id);
    }
  }

  function handleDragLeave(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const { clientX, clientY } = event;
    const outside =
      clientX < bounds.left ||
      clientX >= bounds.right ||
      clientY < bounds.top ||
      clientY >= bounds.bottom;

    if (outside) {
      setHotTileId(null);
      onDragLeave?.();
    }
  }

  function handleDrop(event) {
    const payload = event.dataTransfer?.getData(
      "application/tout-sandbox-item",
    );
    const widgetType = event.dataTransfer?.getData("widget-type");
    if (!payload && !widgetType) return;

    event.preventDefault();
    event.stopPropagation();
    setHotTileId(null);
    setRipple(true);
    setTimeout(() => setRipple(false), 500);

    if (payload) {
      let itemObj = payload;
      try {
        itemObj = JSON.parse(payload);
      } catch {
        // keep as-is
      }

      // detect widget element under drop (if any)
      // Only treat clicks on the widget badge area as a direct-target drop.
      const headerEl = event.target.closest("[data-widget-badge]");
      const preferredWidgetId = headerEl
        ? headerEl.getAttribute("data-widget-badge")
        : null;

      // derive targetType using the same logic as the merge planner
      const planPreview = buildSandboxMergePlan(itemObj, tile.widgets ?? []);

      const targetType = planPreview.targetType;
      // For note drops, never offer existing note widgets as targets
      const matching = targetType
        ? (tile.widgets || []).filter(
            (w) => w.type === targetType && itemObj.type !== "note",
          )
        : [];

      // if multiple matches and drop wasn't directly on a specific visible widget, show picker
      if (matching.length > 1 && !preferredWidgetId) {
        // show picker UI anchored to cursor
        setPicker({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          items: matching,
          dragItem: itemObj,
        });
      } else {
        onDropItem?.(
          itemObj,
          tile.id,
          preferredWidgetId ? { preferredWidgetId } : undefined,
        );
      }
    } else {
      onDropWidgetType?.(widgetType, tile.id);
    }

    endDrag();
  }

  return (
    <motion.div
      className={`${styles.tile} ${isCollapsed ? styles.collapsed : ""} ${showHot ? styles.dropTarget : ""}`}
      style={{
        position: "absolute",
        background: "var(--color-surface)",
        ...dropHighlightStyle,
      }}
      animate={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
      transition={transition}
      onClick={onExpand}
      onDragOver={handleDragOver}
      onDragEnter={onDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid={`tile-${tile.id}`}
    >
      {/* Picker for selecting which matching widget to drop into. Rendered
          through a portal (see WidgetPicker) so it's never clipped by this
          tile's own overflow/transform — see fix notes for why that
          mattered here. */}
      <AnimatePresence>
        {picker?.visible ? (
          <WidgetPicker
            x={picker.x}
            y={picker.y}
            items={picker.items}
            onSelect={(widget) => {
              setPicker(null);
              onDropItem?.(picker.dragItem, tile.id, {
                preferredWidgetId: widget.id,
              });
            }}
            onCancel={() => setPicker(null)}
          />
        ) : null}
      </AnimatePresence>
      {ripple ? (
        <motion.div
          initial={{ opacity: 1, scale: 0.7 }}
          animate={{ opacity: 0, scale: isCollapsed ? 1 : 1.2 }}
          transition={{ duration: 0.5 }}
          className={styles.dropRipple}
          style={{
            background: `radial-gradient(circle at center, ${withAlpha(tileColor, "28")} 0%, transparent 70%)`,
            backgroundSize: isCollapsed ? "80% 80%" : "200% 200%",
          }}
        />
      ) : null}

      <div
        className={styles.accent}
        style={{
          background: `linear-gradient(90deg, ${withAlpha(tileColor, "90")}, transparent)`,
        }}
      />

      {isActiveHover && hoverText && tile.widgets?.length > 0 ? (
        <div
          className={styles.hoverHint}
          style={
            hoverColor && !hoverInvalid
              ? { borderColor: withAlpha(hoverColor, "60") }
              : hoverInvalid
                ? { borderColor: "rgba(217, 91, 120, 0.5)" }
                : undefined
          }
        >
          {hoverText}
        </div>
      ) : null}

      {isCollapsed ? (
        <div className={styles.collapsedStack}>
          <div className={styles.collapsedRow}>
            <span className={styles.collapsedTitle}>{collapsedTitle}</span>
            {collapsedTags.length > 0 ? (
              <div className={styles.collapsedTags}>
                {collapsedTags.map((tag) => (
                  <span key={tag} className={styles.collapsedTag}>
                    {tag}
                  </span>
                ))}
                {tags.length > 2 && (
                  <span className={styles.collapsedMore}>
                    +{tags.length - 2}
                  </span>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div className={styles.header}>
            <div
              className={styles.emojiBox}
              style={{
                background: withAlpha(tileColor, "14"),
                borderColor: withAlpha(tileColor, "28"),
              }}
            >
              {tile.emoji ? (
                <span className={styles.emoji}>{tile.emoji}</span>
              ) : (
                <span className={styles.emojiFallback}>{EMPTY_TILE_EMOJI}</span>
              )}
            </div>
            <div className={styles.titleBlock}>
              <div className={styles.titleRow}>
                <span className={styles.title}>{tile.title}</span>
                <span className={styles.expandIcon}>↗</span>
              </div>
              {tags.length > 0 && (
                <div className={styles.tagRow}>
                  {tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                  {tile.pinned && <span className={styles.pin}>◆</span>}
                </div>
              )}
            </div>
          </div>

          {tile.widgets?.length > 0 ? (
            <div
              className={styles.content}
              data-testid={`tile-content-${tile.id}`}
            >
              {tile.widgets.map((widget) => (
                <div key={widget.id} data-widget-id={widget.id}>
                  <WidgetHeader
                    widget={widget}
                    variant="dashboard"
                    onUpdateWidget={onUpdateWidget}
                  />
                  <WidgetRenderer widget={widget} readOnly={readOnly} />
                </div>
              ))}
            </div>
          ) : (
            <div
              className={`${styles.blankShell} ${showHot ? styles.blankShellHot : ""}`}
              style={
                showHot && hoverColor && !hoverInvalid
                  ? {
                      borderColor: withAlpha(hoverColor, "80"),
                      background: withAlpha(hoverColor, "0f"),
                    }
                  : showHot && hoverInvalid
                    ? { borderColor: "rgba(217, 91, 120, 0.6)" }
                    : undefined
              }
            >
              <span className={styles.blankIcon}>⊕</span>
              <p className={styles.blankText}>
                {hoverText ||
                  (showHot
                    ? "Drop here to begin"
                    : "Drag a widget or note here")}
              </p>
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

export { BentoTile };
