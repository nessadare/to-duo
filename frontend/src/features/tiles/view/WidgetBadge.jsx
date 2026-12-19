import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { useEffect, useRef, useState } from "react";
import styles from "./WidgetBadge.module.css";

function WidgetBadge({ type, title, onClick, widgetId, onUpdateWidget }) {
  const meta = WIDGET_REGISTRY[type];
  const clickTimerRef = useRef(null);
  const suppressNextClickRef = useRef(false);
  const inputRef = useRef(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(title || meta?.label || "");
  const [originalTitle, setOriginalTitle] = useState(
    title || meta?.label || "",
  );
  const [didUpdateFlash, setDidUpdateFlash] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      const next = title || meta?.label || "";
      setEditValue(next);
      setOriginalTitle(next);
    }
  }, [isEditing, meta?.label, title]);

  useEffect(() => {
    if (!isEditing) return;
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [isEditing]);

  if (!meta) return null;

  function clearClickTimer() {
    if (!clickTimerRef.current) return;
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = null;
  }

  function handleClick(event) {
    event.stopPropagation();
    event.preventDefault();
    if (isEditing) return;

    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    clearClickTimer();
    clickTimerRef.current = setTimeout(() => {
      onClick?.(widgetId || type);
      clickTimerRef.current = null;
    }, 180);
  }

  function handleDoubleClick(event) {
    if (!onUpdateWidget) return;
    event.stopPropagation();
    event.preventDefault();
    clearClickTimer();
    suppressNextClickRef.current = true;

    const current = title || meta?.label || "";
    setOriginalTitle(current);
    setEditValue(current);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setEditValue(originalTitle);
    setIsEditing(false);
  }

  function handleSaveEdit() {
    const trimmed = editValue.trim();
    const fallback = originalTitle;
    const nextTitle = trimmed || fallback;

    if (
      nextTitle !== originalTitle &&
      widgetId &&
      typeof onUpdateWidget === "function"
    ) {
      Promise.resolve(onUpdateWidget(widgetId, { title: nextTitle })).then(
        () => {
          setDidUpdateFlash(true);
          setTimeout(() => setDidUpdateFlash(false), 220);
        },
      );
    }

    setIsEditing(false);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSaveEdit();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelEdit();
    }
  }

  return (
    <span
      data-widget-badge={widgetId || type}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className={`${styles.badge} ${didUpdateFlash ? styles.badgeUpdated : ""}`}
      style={{
        color: meta.color,
        borderColor: `${meta.color}28`,
        "--widget-badge-bg": `${meta.color}12`,
        "--widget-badge-bg-hover": `${meta.color}24`,
      }}
    >
      <span className={styles.badgeIcon}>{meta.icon}</span>
      <span className={styles.badgeTitle}>
        {isEditing ? (
          <input
            ref={inputRef}
            value={editValue}
            onChange={(event) => setEditValue(event.target.value)}
            onBlur={handleSaveEdit}
            onKeyDown={handleKeyDown}
            className={styles.inlineInput}
          />
        ) : (
          <span>{title || meta.label}</span>
        )}
      </span>
    </span>
  );
}

export { WidgetBadge };
