import { IconActionButton } from "@/shared/ui/IconActionButton";
import { PillToggleButton } from "@/shared/ui/PillToggleButton";
import { WidgetEmptyState } from "@/shared/ui/WidgetEmptyState";
import { useState } from "react";
import { useMediaGridWidgetViewModel } from "../viewmodel/useMediaGridWidgetViewModel";
import styles from "./MediaGridWidgetView.module.css";

function MediaCell({ item, readOnly, onToggleFavorite, onDelete, layoutMode }) {
  const resolvedImageUrl = item.imageUrl || item.source || "";
  const hasSource = Boolean(resolvedImageUrl);
  const isQuote = Boolean(item.isQuote && !hasSource);
  const isList = layoutMode === "list";

  return (
    <div
      className={`${styles.cell} ${hasSource ? "" : styles.placeholder} ${isQuote ? styles.quoteCell : ""} ${isList && hasSource ? styles.listImageCell : ""} ${item.isShuffled ? styles.shuffled : ""}`}
      style={
        hasSource && !isList
          ? { backgroundImage: `url(${resolvedImageUrl})` }
          : undefined
      }
      data-testid={`media-cell-${item.id}`}
    >
      {isList && hasSource ? (
        <>
          <div
            className={styles.listMediaThumb}
            style={{ backgroundImage: `url(${resolvedImageUrl})` }}
          />
          <div className={styles.listMediaBody}>
            <p className={styles.listCaption}>
              {item.caption || item.title || ""}
            </p>
            <div className={styles.listCellFooter}>
              <IconActionButton
                className={styles.favBtn}
                data-active={item.favorite}
                disabled={readOnly}
                aria-label={item.favorite ? "Unfavorite" : "Favorite"}
                onClick={() => onToggleFavorite(item.id, item.favorite)}
              >
                {item.favorite ? "★" : "☆"}
              </IconActionButton>
            </div>
          </div>
        </>
      ) : isQuote ? (
        <>
          <p className={styles.quote}>"{item.quote}"</p>
          <div className={styles.cardFooter}>
            <p className={styles.source}>
              — {item.sourceAttribution || "Unknown"}
            </p>
            <IconActionButton
              className={styles.favBtn}
              data-active={item.favorite}
              disabled={readOnly}
              aria-label={item.favorite ? "Unfavorite" : "Favorite"}
              onClick={() => onToggleFavorite(item.id, item.favorite)}
            >
              {item.favorite ? "★" : "☆"}
            </IconActionButton>
          </div>
        </>
      ) : (
        <>
          {!hasSource && (
            <div className={styles.placeholderVisual} aria-hidden="true">
              <span className={styles.placeholderIcon}>⊞</span>
            </div>
          )}
          <div
            className={`${styles.cellOverlay} ${!hasSource ? styles.placeholderOverlay : ""}`}
          >
            <span className={styles.caption}>
              {item.caption || item.title || (hasSource ? "" : "No image")}
            </span>
            <IconActionButton
              className={styles.favBtn}
              data-active={item.favorite}
              disabled={readOnly}
              aria-label={item.favorite ? "Unfavorite" : "Favorite"}
              onClick={() => onToggleFavorite(item.id, item.favorite)}
            >
              {item.favorite ? "★" : "☆"}
            </IconActionButton>
          </div>
        </>
      )}
      {!readOnly && (
        <IconActionButton
          className={styles.deleteBtn}
          destructive
          onClick={() => onDelete(item.id)}
          aria-label={`Delete media "${item.title || item.quote || item.source || "item"}"`}
        >
          ×
        </IconActionButton>
      )}
    </div>
  );
}

const layoutModes = [
  ["grid", "Grid"],
  ["list", "List"],
  ["masonry", "Masonry"],
];

function MediaGridWidgetView({ widget, readOnly }) {
  const [source, setSource] = useState("");
  const [quote, setQuote] = useState("");
  const [quoteSource, setQuoteSource] = useState("");
  const [addError, setAddError] = useState("");
  const [search, setSearch] = useState("");
  const [layoutMode, setLayoutMode] = useState("grid");
  const [shuffleHighlightId, setShuffleHighlightId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const vm = useMediaGridWidgetViewModel(widget.id, { searchQuery: search });

  if (vm.isLoading) return null;

  const mediaItems = vm.displayedMediaItems ?? vm.mediaItems ?? [];
  const displayedItems = mediaItems.map((item) => ({
    ...item,
    isShuffled: shuffleHighlightId === item.id,
  }));

  function closeAddForm() {
    setShowAddForm(false);
    setSource("");
    setQuote("");
    setQuoteSource("");
    setAddError("");
  }

  function isHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    const trimmedSource = source.trim();
    const trimmedQuote = quote.trim();
    const trimmedQuoteSource = quoteSource.trim();

    if (!trimmedSource && !trimmedQuote) {
      setAddError("Add an image URL or a quote.");
      return;
    }

    if (trimmedSource && !isHttpUrl(trimmedSource)) {
      setAddError("Image URL must be a valid http:// or https:// URL.");
      return;
    }

    setAddError("");

    const payload = {
      ...(trimmedSource ? { source: trimmedSource } : {}),
      ...(trimmedQuote ? { caption: trimmedQuote } : {}),
      ...(trimmedQuoteSource ? { title: trimmedQuoteSource } : {}),
    };

    try {
      await vm.createMediaItem(payload);
      closeAddForm();
    } catch {
      setAddError("Could not add media. Please try again.");
    }
  }

  function handleFormKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeAddForm();
    }
  }

  function shuffleHighlight() {
    if (displayedItems.length < 2) return;
    const randomItem =
      displayedItems[Math.floor(Math.random() * displayedItems.length)];
    setShuffleHighlightId(randomItem.id);
    window.setTimeout(() => {
      setShuffleHighlightId(null);
    }, 900);
  }

  return (
    <div className={styles.widget}>
      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          placeholder="Search media…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className={styles.layoutActions}>
          <div className={styles.layoutToggleRow}>
            {layoutModes.map(([layout, label]) => (
              <PillToggleButton
                key={layout}
                active={layoutMode === layout}
                aria-pressed={layoutMode === layout}
                onClick={() => setLayoutMode(layout)}
              >
                {label}
              </PillToggleButton>
            ))}
          </div>
          {displayedItems.length > 1 && (
            <PillToggleButton
              className={styles.shuffleBtn}
              active={false}
              onClick={shuffleHighlight}
              aria-label="Shuffle highlight"
            >
              ⇄
            </PillToggleButton>
          )}
        </div>
      </div>

      {displayedItems.length > 0 && (
        <div
          className={`${styles.mediaGrid} ${layoutMode === "grid" ? styles.layoutGrid : ""} ${layoutMode === "list" ? styles.layoutList : ""} ${layoutMode === "masonry" ? styles.layoutMasonry : ""}`}
        >
          {displayedItems.map((item) => (
            <div key={item.id} className={styles.mediaWrap}>
              <MediaCell
                item={item}
                readOnly={readOnly}
                onToggleFavorite={vm.toggleFavorite}
                onDelete={vm.deleteMediaItem}
                layoutMode={layoutMode}
              />
            </div>
          ))}
        </div>
      )}

      {displayedItems.length === 0 && (
        <WidgetEmptyState
          icon="◫"
          message={
            readOnly ? "No media" : "Add your first media card or quote."
          }
        />
      )}

      {!readOnly && (
        <>
          <button
            type="button"
            className={styles.addTrigger}
            aria-expanded={showAddForm}
            aria-controls={`media-grid-add-form-${widget.id}`}
            onClick={() => {
              if (showAddForm) {
                closeAddForm();
                return;
              }
              setShowAddForm(true);
            }}
          >
            {showAddForm ? "- Hide add media form" : "+ Add media"}
          </button>

          {showAddForm && (
            <form
              id={`media-grid-add-form-${widget.id}`}
              className={styles.addForm}
              onSubmit={handleAdd}
              onKeyDown={handleFormKeyDown}
            >
              <textarea
                className={styles.addTextarea}
                placeholder="Quote or verse…"
                value={quote}
                rows={2}
                onChange={(e) => {
                  setQuote(e.target.value);
                  if (addError) setAddError("");
                }}
              />
              <input
                className={styles.addInput}
                placeholder="Source (e.g. NIV, Rumi)"
                value={quoteSource}
                onChange={(e) => {
                  setQuoteSource(e.target.value);
                  if (addError) setAddError("");
                }}
              />
              <input
                className={styles.addInput}
                placeholder="Image URL…"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  if (addError) setAddError("");
                }}
              />
              {addError && <p className={styles.addError}>{addError}</p>}
              <button type="submit" hidden />
            </form>
          )}
        </>
      )}
    </div>
  );
}

export { MediaGridWidgetView };
