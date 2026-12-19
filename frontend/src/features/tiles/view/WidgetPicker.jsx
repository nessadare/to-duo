import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./WidgetPicker.module.css";

const MENU_MARGIN = 12;
const FALLBACK_WIDTH = 220;
const FALLBACK_HEIGHT = 200;

function clampToViewport(x, y, menuEl) {
  if (typeof window === "undefined") return { x, y };
  const width = menuEl?.offsetWidth || FALLBACK_WIDTH;
  const height = menuEl?.offsetHeight || FALLBACK_HEIGHT;
  const maxX = Math.max(window.innerWidth - width - MENU_MARGIN, MENU_MARGIN);
  const maxY = Math.max(window.innerHeight - height - MENU_MARGIN, MENU_MARGIN);
  return {
    x: Math.min(Math.max(x, MENU_MARGIN), maxX),
    y: Math.min(Math.max(y, MENU_MARGIN), maxY),
  };
}

function WidgetPicker({ x, y, items, onSelect, onCancel }) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ x, y });
  const [activeIndex, setActiveIndex] = useState(0);

  // Position is computed after mount so we can measure the menu's real
  // size and clamp it inside the viewport instead of letting it clip off
  // the edge of the screen.
  useLayoutEffect(() => {
    setPosition(clampToViewport(x, y, menuRef.current));
  }, [x, y]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") {
        onCancel();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % items.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex(
          (current) => (current - 1 + items.length) % items.length,
        );
      } else if (event.key === "Enter") {
        event.preventDefault();
        const item = items[activeIndex];
        if (item) onSelect(item);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items, activeIndex, onSelect, onCancel]);

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      <motion.div
        ref={menuRef}
        data-picker
        role="menu"
        aria-label="Select target widget"
        className={styles.menu}
        style={{ left: position.x, top: position.y }}
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4 }}
        transition={{ duration: 0.14, ease: "easeOut" }}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.heading}>Select target widget</div>
        <div className={styles.list}>
          {items.map((widget, index) => {
            const meta = WIDGET_REGISTRY[widget.type];
            return (
              <button
                key={widget.id}
                type="button"
                role="menuitem"
                className={styles.item}
                data-active={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(widget);
                }}
              >
                <span
                  className={styles.itemIcon}
                  style={{ color: meta?.color }}
                >
                  {meta?.icon ?? "◈"}
                </span>
                <span className={styles.itemLabel}>
                  {widget.title || meta?.label || widget.type}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.cancel}
          onClick={(event) => {
            event.stopPropagation();
            onCancel();
          }}
        >
          Cancel
        </button>
      </motion.div>
    </div>,
    document.body,
  );
}

export { WidgetPicker };