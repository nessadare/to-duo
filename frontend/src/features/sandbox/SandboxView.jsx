import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { useState } from "react";
import { useDragContext } from "../../contexts/DragContext";
import { useUiStore } from "../../stores/uiStore";
import styles from "./SandboxView.module.css";

const SANDBOX_TYPE_OPTIONS = [
  { value: "task", label: "Task" },
  { value: "link", label: "Link" },
  { value: "resource", label: "Resource" },
  { value: "note", label: "Note" },
  { value: "calendar", label: "Calendar" },
  { value: "mediagrid", label: "Media" },
];

const DEFAULT_DATA = {
  task: { description: "", dueDate: "" },
  link: { url: "", title: "" },
  resource: { title: "", url: "" },
  note: { content: "" },
  calendar: { title: "", startAt: "", endAt: "" },
  mediagrid: { source: "", title: "" },
};

function detectType(text) {
  if (text.startsWith("http://") || text.startsWith("https://")) {
    return "link";
  }
  return "task";
}

function toIsoDateTime(value) {
  if (!value) return undefined;
  return new Date(value).toISOString();
}

function isValidUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function SandboxView({ items = [], onAddItem, onRemoveItem }) {
  const isSandboxOpen = useUiStore((s) => s.isSandboxOpen);
  const setIsSandboxOpen = useUiStore((s) => s.setIsSandboxOpen);
  const { isDragging, dragType, startDrag, endDrag } = useDragContext();

  const [mode, setMode] = useState("quick");
  const [selectedType, setSelectedType] = useState("task");
  const [formData, setFormData] = useState(DEFAULT_DATA.task);
  const [quickText, setQuickText] = useState("");
  const [submitError, setSubmitError] = useState({ message: "", field: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draggingId, setDraggingId] = useState(null);

  function getDragText(item) {
    if (item?.type === "note") return item.data?.content || item.text || "note";
    if (item?.type === "link") return item.data?.url || item.text || "link";
    return item?.text || item?.title || item?.type || "item";
  }

  function handleDragStart(event, item) {
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData(
      "application/tout-sandbox-item",
      JSON.stringify(item),
    );
    event.dataTransfer.setData("sandbox-item-id", String(item.id));
    event.dataTransfer.setData("text/plain", getDragText(item));

    const dragImg = document.createElement("div");
    dragImg.textContent = getDragText(item).replace(/\s+/g, " ").slice(0, 80);
    dragImg.style.position = "absolute";
    dragImg.style.top = "-1000px";
    dragImg.style.padding = "8px 12px";
    dragImg.style.background = "#161616";
    dragImg.style.border = "2px solid rgba(229, 177, 67, 0.35)";
    dragImg.style.borderRadius = "8px";
    dragImg.style.color = "#f5f5f5";
    dragImg.style.fontSize = "12px";
    dragImg.style.fontFamily = "sans-serif";
    dragImg.style.maxWidth = "280px";
    dragImg.style.whiteSpace = "nowrap";
    dragImg.style.overflow = "hidden";
    dragImg.style.textOverflow = "ellipsis";
    document.body.appendChild(dragImg);
    event.dataTransfer.setDragImage(dragImg, 0, 0);
    setTimeout(() => document.body.removeChild(dragImg), 0);

    setDraggingId(item.id);
    startDrag("sandbox", item);
  }

  function handleDragEnd() {
    setDraggingId(null);
    endDrag();
  }

  async function handleQuickSubmit(event) {
    event?.preventDefault?.();
    const trimmed = quickText.trim();
    if (!trimmed) {
      setSubmitError({
        message: "Please enter a task description",
        field: "quickText",
      });
      return;
    }
    if (!onAddItem) return;

    const type = detectType(trimmed);
    if (type === "link" && !isValidUrl(trimmed)) {
      setSubmitError({
        message: "Please enter a valid URL",
        field: "quickText",
      });
      return;
    }

    const payload =
      type === "link"
        ? {
            type,
            text: trimmed,
            data: { url: trimmed, title: trimmed },
            tags: [],
          }
        : {
            type,
            text: trimmed,
            data: { text: trimmed },
            tags: [],
          };

    try {
      setIsSubmitting(true);
      await onAddItem(payload);
      setQuickText("");
      setSubmitError({ message: "", field: "" });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDetailedSubmit(event) {
    event.preventDefault();
    if (!onAddItem) return;

    let text = "";
    let data = { ...formData };

    if (selectedType === "task") {
      text = (formData.description || "").trim();
      if (!text) {
        setSubmitError({
          message: "Please enter a task description",
          field: "taskDescription",
        });
        return;
      }
      data = {
        text,
        dueDate: formData.dueDate || undefined,
      };
    } else if (selectedType === "link") {
      const url = (formData.url || "").trim();
      if (!url || !isValidUrl(url)) {
        setSubmitError({
          message: "Please enter a valid URL",
          field: "linkUrl",
        });
        return;
      }
      text = (formData.title || url).trim();
      data = { url, title: text };
    } else if (selectedType === "resource") {
      const title = (formData.title || "").trim();
      if (!title) {
        setSubmitError({
          message: "Please fill in all required fields",
          field: "resourceTitle",
        });
        return;
      }
      const url = (formData.url || "").trim();
      if (url && !isValidUrl(url)) {
        setSubmitError({
          message: "Please enter a valid URL",
          field: "resourceUrl",
        });
        return;
      }
      text = title;
      data = {
        url: url || undefined,
        title,
      };
    } else if (selectedType === "note") {
      const content = (formData.content || "").trim();
      if (!content) {
        setSubmitError({
          message: "Please fill in all required fields",
          field: "noteContent",
        });
        return;
      }
      text = content;
      data = { content };
    } else if (selectedType === "calendar") {
      const title = (formData.title || "").trim();
      if (!title) {
        setSubmitError({
          message: "Please fill in all required fields",
          field: "calendarTitle",
        });
        return;
      }
      text = title;
      data = {
        title,
        startAt: toIsoDateTime(formData.startAt) || undefined,
        endAt: toIsoDateTime(formData.endAt) || undefined,
      };
    } else if (selectedType === "mediagrid") {
      const source = (formData.source || "").trim();
      if (!source) {
        setSubmitError({
          message: "Please fill in all required fields",
          field: "mediaSource",
        });
        return;
      }
      if (!isValidUrl(source)) {
        setSubmitError({
          message: "Please enter a valid URL",
          field: "mediaSource",
        });
        return;
      }
      text = (formData.title || source).trim();
      data = { source, title: text };
    }

    try {
      setIsSubmitting(true);
      await onAddItem({ type: selectedType, text, data, tags: [] });
      setFormData(DEFAULT_DATA[selectedType]);
      setSubmitError({ message: "", field: "" });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleTypeChange(nextType) {
    setSelectedType(nextType);
    setFormData(DEFAULT_DATA[nextType] || {});
    setSubmitError({ message: "", field: "" });
  }

  return (
    <div className={styles.shell}>
      <div
        className={`${styles.drawer} ${isSandboxOpen ? styles.open : styles.closed} ${isDragging && dragType === "sandbox" ? styles.drawerHidden : ""}`}
        data-testid="sandbox-drawer"
        data-drag-hidden={
          isDragging && dragType === "sandbox" ? "true" : "false"
        }
      >
        <div className={styles.header}>
          <h3 className={styles.title}>Sandbox</h3>
          <p className={styles.subtitle}>Capture now, place into tiles later</p>

          <div className={styles.modeToggle}>
            <button
              type="button"
              aria-label="Switch to quick sandbox mode"
              className={`${styles.modeBtn} ${mode === "quick" ? styles.modeBtnActive : ""}`}
              onClick={() => {
                setMode("quick");
                setSubmitError({ message: "", field: "" });
              }}
            >
              Quick
            </button>
            <button
              type="button"
              aria-label="Switch to detailed sandbox mode"
              className={`${styles.modeBtn} ${mode === "detailed" ? styles.modeBtnActive : ""}`}
              onClick={() => {
                setMode("detailed");
                setSubmitError({ message: "", field: "" });
              }}
            >
              Detailed
            </button>
          </div>

          {mode === "quick" ? (
            <>
              <form className={styles.quickRow} onSubmit={handleQuickSubmit}>
                <input
                  className={`${styles.addInput} ${submitError.field === "quickText" ? styles.inputError : ""}`}
                  aria-label="Quick add sandbox item"
                  aria-invalid={submitError.field === "quickText"}
                  placeholder="Paste link or type a task..."
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                />
                <button
                  type="submit"
                  aria-label="Add sandbox item quickly"
                  className={styles.addBtn}
                  disabled={isSubmitting}
                >
                  +
                </button>
              </form>
              {submitError.message ? (
                <p className={styles.errorText} role="alert" aria-live="polite">
                  {submitError.message}
                </p>
              ) : null}
            </>
          ) : (
            <form
              className={styles.detailedForm}
              onSubmit={handleDetailedSubmit}
            >
              <select
                className={styles.select}
                aria-label="Sandbox item type"
                value={selectedType}
                onChange={(e) => handleTypeChange(e.target.value)}
              >
                {SANDBOX_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value === "link"
                      ? "↗ Link"
                      : `${WIDGET_REGISTRY[option.value]?.icon || "◈"} ${option.label}`}
                  </option>
                ))}
              </select>

              {selectedType === "task" ? (
                <>
                  <input
                    className={`${styles.addInput} ${submitError.field === "taskDescription" ? styles.inputError : ""}`}
                    aria-label="Task description"
                    aria-invalid={submitError.field === "taskDescription"}
                    placeholder="Task description"
                    value={formData.description || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                  />
                  <input
                    type="date"
                    className={styles.addInput}
                    aria-label="Task due date"
                    value={formData.dueDate || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        dueDate: e.target.value,
                      }))
                    }
                  />
                </>
              ) : null}

              {selectedType === "link" || selectedType === "resource" ? (
                <>
                  <input
                    className={`${styles.addInput} ${submitError.field === "linkUrl" || submitError.field === "resourceTitle" ? styles.inputError : ""}`}
                    aria-label={
                      selectedType === "link" ? "Link URL" : "Resource title"
                    }
                    aria-invalid={
                      submitError.field === "linkUrl" ||
                      submitError.field === "resourceTitle"
                    }
                    placeholder={selectedType === "link" ? "URL" : "Title"}
                    value={
                      selectedType === "link"
                        ? formData.url || ""
                        : formData.title || ""
                    }
                    onChange={(e) =>
                      setFormData((prev) =>
                        selectedType === "link"
                          ? { ...prev, url: e.target.value }
                          : { ...prev, title: e.target.value },
                      )
                    }
                  />
                  <input
                    className={`${styles.addInput} ${submitError.field === "resourceUrl" ? styles.inputError : ""}`}
                    aria-label={
                      selectedType === "link" ? "Link title" : "Resource URL"
                    }
                    aria-invalid={submitError.field === "resourceUrl"}
                    placeholder={
                      selectedType === "link"
                        ? "Title (optional)"
                        : "URL (optional)"
                    }
                    value={
                      selectedType === "link"
                        ? formData.title || ""
                        : formData.url || ""
                    }
                    onChange={(e) =>
                      setFormData((prev) =>
                        selectedType === "link"
                          ? { ...prev, title: e.target.value }
                          : { ...prev, url: e.target.value },
                      )
                    }
                  />
                </>
              ) : null}

              {selectedType === "note" ? (
                <textarea
                  className={`${styles.addInput} ${styles.addTextarea} ${submitError.field === "noteContent" ? styles.inputError : ""}`}
                  aria-label="Note content"
                  aria-invalid={submitError.field === "noteContent"}
                  placeholder="Note content"
                  value={formData.content || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      content: e.target.value,
                    }))
                  }
                />
              ) : null}

              {selectedType === "calendar" ? (
                <>
                  <input
                    className={`${styles.addInput} ${submitError.field === "calendarTitle" ? styles.inputError : ""}`}
                    aria-label="Event title"
                    aria-invalid={submitError.field === "calendarTitle"}
                    placeholder="Event title"
                    value={formData.title || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                  />
                  <input
                    type="datetime-local"
                    className={styles.addInput}
                    aria-label="Event start time"
                    value={formData.startAt || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        startAt: e.target.value,
                      }))
                    }
                  />
                  <input
                    type="datetime-local"
                    className={styles.addInput}
                    aria-label="Event end time"
                    value={formData.endAt || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        endAt: e.target.value,
                      }))
                    }
                  />
                </>
              ) : null}

              {selectedType === "mediagrid" ? (
                <>
                  <input
                    className={`${styles.addInput} ${submitError.field === "mediaSource" ? styles.inputError : ""}`}
                    aria-label="Media URL"
                    aria-invalid={submitError.field === "mediaSource"}
                    placeholder="Media URL"
                    value={formData.source || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        source: e.target.value,
                      }))
                    }
                  />
                  <input
                    className={styles.addInput}
                    aria-label="Media title"
                    placeholder="Title (optional)"
                    value={formData.title || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                  />
                </>
              ) : null}

              <button
                type="submit"
                aria-label="Add sandbox item"
                className={styles.detailSubmit}
                disabled={isSubmitting}
              >
                + Add
              </button>
              {submitError.message ? (
                <p className={styles.errorText} role="alert" aria-live="polite">
                  {submitError.message}
                </p>
              ) : null}
            </form>
          )}
        </div>

        <div className={styles.itemList}>
          {items.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>◈</div>
              <p className={styles.empty}>No sandbox items yet.</p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`${styles.item} ${draggingId === item.id ? styles.itemDragging : ""}`}
                draggable
                onDragStart={(event) => handleDragStart(event, item)}
                onDragEnd={handleDragEnd}
              >
                <div className={styles.itemBody}>
                  <span className={styles.itemTitle}>
                    {item.text || item.title || item.type}
                  </span>
                  <span className={styles.itemType}>{item.type}</span>
                  <span className={styles.itemHint}>drag to tile</span>
                </div>
                {onRemoveItem && (
                  <button
                    className={styles.removeBtn}
                    type="button"
                    aria-label={`Remove sandbox item ${item.text || item.type}`}
                    onClick={() => onRemoveItem(item.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className={styles.footer}>{items.length} items</div>
      </div>
    </div>
  );
}

export { SandboxView };
