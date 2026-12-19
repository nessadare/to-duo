import { useDragContext } from "@/contexts/DragContext";
import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { useState } from "react";
import styles from "./FABToolbox.module.css";

function MenuItem({ type, wt, onDragStart, onDragEnd }) {
  return (
    <div
      draggable="true"
      onDragStart={(event) => onDragStart(event, type)}
      onDragEnd={onDragEnd}
      className={styles.menuItem}
    >
      <span className={styles.menuItemIcon} style={{ color: wt.color }}>
        {wt.icon}
      </span>
      <div className={styles.menuItemBody}>
        <div className={styles.menuItemLabel}>{wt.label}</div>
        <div className={styles.menuItemDesc}>{wt.desc}</div>
      </div>
    </div>
  );
}

function BlankTileItem({ onCreateBlankTile, onClose }) {
  return (
    <div
      onClick={() => {
        onCreateBlankTile();
        onClose();
      }}
      className={styles.blankTileItem}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onCreateBlankTile();
          onClose();
        }
      }}
    >
      <span className={styles.blankTileIcon}>⊕</span>
      <div>
        <div className={styles.blankTileLabel}>Blank tile</div>
        <div className={styles.blankTileDesc}>Start with no widgets</div>
      </div>
    </div>
  );
}

function FABButton({ open, toggleOpen }) {
  return (
    <button
      type="button"
      onClick={toggleOpen}
      className={`${styles.fabButton} ${open ? styles.fabButtonOpen : ""}`}
      aria-label={open ? "Close toolbox" : "Open toolbox"}
      aria-expanded={open}
    >
      <span className={`${styles.fabIcon} ${open ? styles.fabIconOpen : ""}`}>
        {open ? "×" : "+"}
      </span>
    </button>
  );
}

function FABToolbox({ onCreateBlankTile }) {
  const [open, setOpen] = useState(false);
  const { startDrag, endDrag } = useDragContext();
  const [dragging, setDragging] = useState(false);

  function handleDragStart(event, type) {
    // debug: drag start
    setDragging(true);
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("widget-type", type);
    event.dataTransfer.setData("text/plain", type);

    const dragImg = event.currentTarget.cloneNode(true);
    dragImg.style.position = "absolute";
    dragImg.style.top = "-1000px";
    document.body.appendChild(dragImg);
    event.dataTransfer.setDragImage(dragImg, 0, 0);
    setTimeout(() => document.body.removeChild(dragImg), 0);

    startDrag("widget", type);
    setTimeout(() => setOpen(false), 50);
  }

  function handleDragEnd() {
    // debug: drag end
    setDragging(false);
    endDrag();
  }

  function toggleOpen() {
    setOpen((prev) => !prev);
  }

  return (
    <div
      className={styles.container}
      data-dragging={dragging ? "true" : "false"}
    >
      <div className={`${styles.menu} ${open ? styles.menuOpen : ""}`}>
        <div className={styles.menuHeader}>
          <span className={styles.menuHeaderText}>Add a widget</span>
        </div>
        {Object.entries(WIDGET_REGISTRY).map(([type, wt]) => (
          <MenuItem
            key={type}
            type={type}
            wt={wt}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          />
        ))}
        <div className={styles.divider} />
        <BlankTileItem
          onCreateBlankTile={onCreateBlankTile}
          onClose={() => setOpen(false)}
        />
      </div>
      <FABButton open={open} toggleOpen={toggleOpen} />
    </div>
  );
}

export { FABToolbox };
