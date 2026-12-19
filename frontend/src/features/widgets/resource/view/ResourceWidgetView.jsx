import { IconActionButton } from "@/shared/ui/IconActionButton";
import { PillToggleButton } from "@/shared/ui/PillToggleButton";
import { WidgetEmptyState } from "@/shared/ui/WidgetEmptyState";
import { useState } from "react";
import { normalizeUrl } from "../lib/normalizeUrl";
import { useResourceWidgetViewModel } from "../viewmodel/useResourceWidgetViewModel";
import styles from "./ResourceWidgetView.module.css";

const sortPills = [
  { id: "added", label: "Recent" },
  { id: "rating", label: "Rating" },
  { id: "alpha", label: "A-Z" },
];

function StarRating({ rating, resourceId, readOnly, onRate }) {
  return (
    <div className={styles.ratingGroup}>
      {[1, 2, 3, 4, 5].map((star) => (
        <IconActionButton
          key={star}
          className={styles.starBtn}
          data-filled={rating != null && star <= rating}
          disabled={readOnly}
          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
          onClick={() => onRate(resourceId, rating === star ? null : star)}
        >
          ★
        </IconActionButton>
      ))}
    </div>
  );
}

function safeHttpUrl(url) {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function Favicon({ url }) {
  const safeUrl = safeHttpUrl(url);
  let domain = "";

  if (safeUrl) {
    domain = new URL(safeUrl).hostname.replace("www.", "");
  }

  const fallbackLetter = domain ? domain.charAt(0).toUpperCase() : "•";

  if (!safeUrl) return null;

  return (
    <span className={styles.favicon} aria-hidden="true">
      {fallbackLetter}
    </span>
  );
}

function getClampedNote(text) {
  if (!text) return "";
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
    const graphemes = Array.from(
      segmenter.segment(text),
      (segment) => segment.segment,
    );
    return graphemes.length > 60
      ? `${graphemes.slice(0, 60).join("")}...`
      : text;
  }
  return text;
}

function ResourceRow({
  resource,
  readOnly,
  onRate,
  onUpdateResource,
  onDelete,
}) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteValue, setNoteValue] = useState(resource.notes || "");
  const safeUrl = safeHttpUrl(resource.url);

  const subtitle = resource.description || "";

  function handleOpen() {
    if (!safeUrl) return;
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardClickable} onClick={handleOpen}>
        {resource.url && <Favicon url={resource.url} />}
        <div className={styles.cardContent}>
          <div className={styles.cardTitle}>
            {resource.title || safeUrl || resource.url}
          </div>
          {subtitle && <div className={styles.cardSubtitle}>{subtitle}</div>}
        </div>
        <div className={styles.cardMeta}>
          {resource.tag && <span className={styles.tag}>{resource.tag}</span>}
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.linkIcon}
              onClick={(e) => e.stopPropagation()}
            >
              ↗
            </a>
          )}
        </div>
      </div>

      <div className={styles.cardFooter}>
        <StarRating
          rating={resource.rating || 0}
          resourceId={resource.id}
          readOnly={readOnly}
          onRate={onRate}
        />

        {!readOnly && (
          <div className={styles.cardActions}>
            <IconActionButton
              className={styles.noteBtn}
              data-open={noteOpen}
              onClick={() => setNoteOpen((value) => !value)}
            >
              {noteOpen ? "Hide note" : "Note"}
            </IconActionButton>
            <button
              className={styles.deleteBtn}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(resource.id);
              }}
              aria-label={`Delete resource "${resource.title || resource.url}"`}
            >
              Remove
            </button>
          </div>
        )}
      </div>

      {noteOpen && !readOnly && (
        <div className={styles.noteWrap}>
          <textarea
            className={styles.noteInput}
            value={noteValue}
            rows={2}
            placeholder="Add a note…"
            onChange={(e) => {
              const value = e.target.value;
              setNoteValue(value);
              onUpdateResource(resource.id, { notes: value });
            }}
          />
        </div>
      )}

      {readOnly && resource.notes && (
        <div className={styles.readOnlyNote}>
          {getClampedNote(resource.notes)}
        </div>
      )}
    </div>
  );
}

function AddResourceForm({ onAdd, onCancel, existingUrls = [] }) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [tag, setTag] = useState("");
  const [addError, setAddError] = useState("");

  // use shared normalizeUrl helper from lib

  async function handleSubmit() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setAddError("Resource title is required.");
      return;
    }

    const rawUrl = url.trim();
    const fallbackUrl =
      trimmedTitle.startsWith("http://") || trimmedTitle.startsWith("https://")
        ? trimmedTitle
        : "";
    const resolvedUrl = rawUrl || fallbackUrl;
    if (!resolvedUrl) {
      setAddError("Enter a URL or paste one in the title field.");
      return;
    }

    const normalizedUrl = normalizeUrl(resolvedUrl);
    let parsed = null;
    try {
      parsed = new URL(normalizedUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        setAddError("URL must start with http:// or https://.");
        return;
      }
    } catch {
      setAddError("Enter a valid URL.");
      return;
    }

    if (existingUrls.includes(normalizedUrl.toLowerCase())) {
      setAddError("This resource URL already exists.");
      return;
    }

    setAddError("");

    let subtitle = "";
    subtitle = parsed.hostname.replace("www.", "");

    try {
      await onAdd({
        url: normalizedUrl,
        title: trimmedTitle,
        description: subtitle || undefined,
        tag: tag.trim() || undefined,
        rating: 0,
      });

      setTitle("");
      setUrl("");
      setTag("");
    } catch {
      setAddError("Could not add resource. Please try again.");
      // Keep values when add fails so the user can retry.
    }
  }

  return (
    <div className={styles.addForm}>
      <input
        autoFocus
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (addError) setAddError("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSubmit();
          if (e.key === "Escape") onCancel();
        }}
        placeholder="Name or paste a URL..."
        className={styles.addInput}
      />

      {title.trim() && (
        <>
          <div className={styles.addRow}>
            <input
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (addError) setAddError("");
              }}
              placeholder="URL (optional)"
              className={styles.addInput}
            />
            <input
              value={tag}
              onChange={(e) => {
                setTag(e.target.value);
                if (addError) setAddError("");
              }}
              placeholder="Tag"
              className={`${styles.addInput} ${styles.tagInput}`}
            />
          </div>

          <div className={styles.addActions}>
            <button
              type="button"
              onClick={handleSubmit}
              className={styles.addBtn}
            >
              Add resource
            </button>
            <button
              type="button"
              onClick={onCancel}
              className={styles.cancelBtn}
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {addError && <p className={styles.addError}>{addError}</p>}
    </div>
  );
}

function ResourceWidgetView({ widget, readOnly }) {
  const [sortMode, setSortMode] = useState("added");
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [adding, setAdding] = useState(false);
  const vm = useResourceWidgetViewModel(widget.id, {
    sortMode,
    searchQuery: search,
    activeTag,
  });

  if (vm.isLoading) return null;

  const tags = vm.tags ?? [];

  return (
    <div className={styles.widget}>
      <div className={styles.controls}>
        <input
          className={styles.searchInput}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
        />
        <div className={styles.sortRow}>
          {sortPills.map((pill) => (
            <PillToggleButton
              key={pill.id}
              active={sortMode === pill.id}
              aria-pressed={sortMode === pill.id}
              onClick={() => setSortMode(pill.id)}
            >
              {pill.label}
            </PillToggleButton>
          ))}
        </div>
      </div>

      {tags.length > 0 && (
        <div className={styles.tagsBar}>
          <span className={styles.filterLabel}>Filter</span>
          {tags.map((resourceTag) => (
            <button
              key={resourceTag}
              type="button"
              className={styles.tagFilter}
              data-active={activeTag === resourceTag}
              onClick={() =>
                setActiveTag((value) =>
                  value === resourceTag ? null : resourceTag,
                )
              }
            >
              {resourceTag}
            </button>
          ))}
        </div>
      )}

      {vm.displayedResources.length === 0 &&
        vm.resources.length === 0 &&
        !readOnly && (
          <WidgetEmptyState message="Add your first resource - a link, place, or reference." />
        )}

      {vm.displayedResources.length === 0 && readOnly && (
        <WidgetEmptyState icon="◈" message="No resources" />
      )}

      {vm.displayedResources.map((resource) => (
        <ResourceRow
          key={resource.id}
          resource={resource}
          readOnly={readOnly}
          onRate={vm.setRating}
          onUpdateResource={vm.updateResource}
          onDelete={vm.deleteResource}
        />
      ))}

      {!readOnly && adding ? (
        <AddResourceForm
          onAdd={async (resource) => {
            await vm.createResource(resource);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
          existingUrls={vm.resources
            .map((item) => item.url)
            .filter(Boolean)
            .map((itemUrl) => itemUrl.toLowerCase())}
        />
      ) : (
        !readOnly && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={styles.addTrigger}
          >
            + Add resource
          </button>
        )
      )}
    </div>
  );
}

export { ResourceWidgetView };
