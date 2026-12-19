import { WidgetEmptyState } from "@/shared/ui/WidgetEmptyState";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNoteWidgetViewModel } from "../viewmodel/useNoteWidgetViewModel";
import styles from "./NoteWidgetView.module.css";

marked.setOptions({ breaks: true, gfm: true });

const SLASH_COMMANDS = [
  { label: "Heading 1", insert: "# " },
  { label: "Heading 2", insert: "## " },
  { label: "Bold", insert: "**bold**" },
  { label: "Italic", insert: "*italic*" },
  { label: "Code", insert: "`code`" },
  { label: "Divider", insert: "\n---\n" },
  { label: "Checklist", insert: "- [ ] " },
  { label: "Quote", insert: "> " },
];

const CHECKLIST_TOKEN = /^(\[[ xX]\])\s+/;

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

function extractTokenText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  if (typeof value.text === "string") return value.text;
  if (typeof value.raw === "string") return value.raw;
  return "";
}

const markdownRenderer = new marked.Renderer();
markdownRenderer.heading = (value, levelArg) => {
  if (value && typeof value === "object") {
    const level = value.depth ?? value.level ?? 1;
    const text = extractTokenText(value);
    return `<h${level} class="note-h${level}">${text}</h${level}>`;
  }

  const level = typeof levelArg === "number" ? levelArg : 1;
  return `<h${level} class="note-h${level}">${extractTokenText(value)}</h${level}>`;
};
markdownRenderer.blockquote = (quote) => {
  const text = extractTokenText(quote);
  return `<blockquote class="note-quote">${text}</blockquote>`;
};
markdownRenderer.hr = () => '<hr class="note-divider" />';
markdownRenderer.codespan = (code) => {
  if (code && typeof code === "object") {
    return `<code class="note-code">${extractTokenText(code)}</code>`;
  }
  return `<code class="note-code">${extractTokenText(code)}</code>`;
};
markdownRenderer.link = (href, title, text) => {
  if (href && typeof href === "object") {
    const tokenHref = safeHttpUrl(href.href || "") || "#";
    const tokenTitle = href.title;
    const tokenText = extractTokenText(href);
    const titleAttr = tokenTitle ? ` title="${tokenTitle}"` : "";
    if (tokenHref === "#") {
      return `<a href="#" rel="noopener noreferrer"${titleAttr}>${tokenText}</a>`;
    }
    return `<a href="${tokenHref}" target="_blank" rel="noopener noreferrer"${titleAttr}>${tokenText}</a>`;
  }

  const safeHref = safeHttpUrl(href || "") || "#";
  const titleAttr = title ? ` title="${title}"` : "";
  if (safeHref === "#") {
    return `<a href="#" rel="noopener noreferrer"${titleAttr}>${text}</a>`;
  }
  return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer"${titleAttr}>${text}</a>`;
};
markdownRenderer.listitem = (value) => {
  if (value && typeof value === "object") {
    const cleanText = extractTokenText(value);

    if (value.task) {
      const done = Boolean(value.checked);
      return `<li class="note-check-item"><span class="note-check ${done ? "note-check-done" : ""}"></span><span class="${done ? "note-check-text-done" : ""}">${cleanText}</span></li>`;
    }

    const checklistMatch = cleanText.match(CHECKLIST_TOKEN);
    if (!checklistMatch) {
      return `<li>${cleanText}</li>`;
    }

    const done = checklistMatch[1].toLowerCase() === "[x]";
    const itemText = cleanText.replace(CHECKLIST_TOKEN, "");
    return `<li class="note-check-item"><span class="note-check ${done ? "note-check-done" : ""}"></span><span class="${done ? "note-check-text-done" : ""}">${itemText}</span></li>`;
  }

  const cleanText = extractTokenText(value);
  const checklistMatch = cleanText.match(CHECKLIST_TOKEN);
  if (!checklistMatch) {
    return `<li>${cleanText}</li>`;
  }

  const done = checklistMatch[1].toLowerCase() === "[x]";
  const itemText = cleanText.replace(CHECKLIST_TOKEN, "");

  return `<li class="note-check-item"><span class="note-check ${done ? "note-check-done" : ""}"></span><span class="${done ? "note-check-text-done" : ""}">${itemText}</span></li>`;
};

function linkifyBareUrls(text) {
  return text.replace(
    /(^|[\s(])(https?:\/\/[^\s)\]]+)/g,
    (full, prefix, url) => `${prefix}[${url}](${url})`,
  );
}

function renderMarkdown(content) {
  if (!content) return "";

  const linked = linkifyBareUrls(content);
  return DOMPurify.sanitize(
    marked.parse(linked, { renderer: markdownRenderer }),
  );
}

function getRelativeTime(timestamp) {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  const diff = Date.now() - date.getTime();

  if (Number.isNaN(date.getTime())) return null;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function NoteWidgetView({
  widget,
  readOnly,
  isExpanded = false,
  onUpdateWidgetData = null,
}) {
  const vm = useNoteWidgetViewModel(widget.id);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [lastEditedAt, setLastEditedAt] = useState(null);
  const [slashMenu, setSlashMenu] = useState(null);
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const debounceRef = useRef(null);
  const saveRequestRef = useRef(0);
  const contentRef = useRef(null);
  const renderedHtml = useMemo(() => renderMarkdown(content), [content]);
  const charCount = content.length;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  // --- Custom height persistence (localStorage) ---
  // We persist height via direct DOM style writes and global pointer events
  // to avoid frequent React re-renders during active resizing.

  function handleContentResizeEnd() {
    const textarea = contentRef.current;
    if (!isExpanded || !textarea) return;

    let newHeight = textarea.offsetHeight;

    // coerce and validate
    newHeight = Number(newHeight);
    if (!Number.isFinite(newHeight)) return;
    newHeight = Math.trunc(newHeight);

    // Persist to server via parent-provided handler
    if (typeof onUpdateWidgetData === "function") {
      try {
        const maybePromise = onUpdateWidgetData(widget.id, {
          customHeight: newHeight,
        });
        if (maybePromise && typeof maybePromise.then === "function") {
          maybePromise.catch((err) => {
            // Surface server errors to the console to aid debugging
            // eslint-disable-next-line no-console
            console.error("Failed to persist widget customHeight:", err);
          });
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("Failed to call onUpdateWidgetData:", e);
      }
    }

    // Ensure the DOM reflects the persisted height immediately
    try {
      textarea.style.height = `${newHeight}px`;
    } catch (e) {
      /* ignore */
    }
  }

  const displayTitle = vm.note?.title ?? title;
  const displayContent = vm.note?.content ?? content;
  const renderedDisplayHtml = useMemo(
    () => renderMarkdown(displayContent),
    [displayContent],
  );
  const displayCharCount = displayContent.length;
  const displayWordCount = displayContent.trim()
    ? displayContent.trim().split(/\s+/).length
    : 0;

  useEffect(() => {
    setTitle("");
    setContent("");
    setSlashMenu(null);
    setSlashSelectedIndex(0);
    setLastEditedAt(null);
    setInitialized(false);
  }, [widget.id]);

  useEffect(() => {
    if (!initialized && vm.note) {
      setTitle(vm.note.title || "");
      setContent(vm.note.content || "");
      setLastEditedAt(vm.note.updatedAt || null);
      setInitialized(true);
    } else if (!initialized && !vm.isLoading) {
      setInitialized(true);
    }
  }, [initialized, vm.note, vm.isLoading]);

  useEffect(() => {
    if (vm.note?.updatedAt) {
      setLastEditedAt(vm.note.updatedAt);
      if (!vm.isSaving) {
        setSaveStatus("saved");
      }
    }
  }, [vm.note?.updatedAt, vm.isSaving]);

  // Apply stored height when expanded and customHeight changes
  useEffect(() => {
    const textarea = contentRef.current;
    if (isExpanded && textarea) {
      try {
        const stored = widget?.customHeight ?? widget?.data?.customHeight;
        if (stored != null) {
          textarea.style.height = `${Number(stored)}px`;
        } else {
          textarea.style.height = "";
        }
      } catch (e) {
        textarea.style.height = "";
      }
    } else if (textarea) {
      // reset to default in compact mode
      textarea.style.height = "";
    }
  }, [isExpanded, widget.id, widget?.customHeight, widget?.data]);
  // Attach global pointer handlers when expanded to reliably detect drag-end
  useEffect(() => {
    const textarea = contentRef.current;
    if (!isExpanded || !textarea) return;

    function onPointerDown() {
      function onPointerUp() {
        try {
          let newHeight = textarea.offsetHeight;
          newHeight = Number(newHeight);
          if (!Number.isFinite(newHeight)) return;
          newHeight = Math.trunc(newHeight);
          if (typeof onUpdateWidgetData === "function") {
            try {
              const maybePromise = onUpdateWidgetData(widget.id, {
                customHeight: newHeight,
              });
              if (maybePromise && typeof maybePromise.then === "function") {
                maybePromise.catch((err) => {
                  // eslint-disable-next-line no-console
                  console.error("Failed to persist widget customHeight:", err);
                });
              }
            } catch (e) {
              // eslint-disable-next-line no-console
              console.error("Failed to call onUpdateWidgetData:", e);
            }
          }
          textarea.style.height = `${newHeight}px`;
        } catch (e) {
          /* ignore */
        } finally {
          window.removeEventListener("pointerup", onPointerUp);
        }
      }

      window.addEventListener("pointerup", onPointerUp, { once: true });
    }

    textarea.addEventListener("pointerdown", onPointerDown);

    return () => {
      textarea.removeEventListener("pointerdown", onPointerDown);
      try {
        // ensure no leftover global listeners
        window.removeEventListener("pointerup", () => {});
      } catch (e) {}
    };
  }, [isExpanded, widget.id]);

  if (vm.isLoading) return null;

  function save(nextTitle, nextContent) {
    clearTimeout(debounceRef.current);
    setSaveStatus("unsaved");
    const requestId = ++saveRequestRef.current;

    debounceRef.current = setTimeout(() => {
      setSaveStatus("saving");
      Promise.resolve(vm.saveNote({ title: nextTitle, content: nextContent }))
        .then(() => {
          if (requestId !== saveRequestRef.current) return;
          setSaveStatus("saved");
          setLastEditedAt(new Date().toISOString());
        })
        .catch(() => {
          if (requestId !== saveRequestRef.current) return;
          setSaveStatus("unsaved");
        });
    }, 500);
  }

  function handleTitleChange(e) {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    save(nextTitle, content);
  }

  function handleContentChange(e) {
    const nextContent = e.target.value;
    const textarea = e.target;
    const cursor = textarea.selectionStart ?? nextContent.length;

    setContent(nextContent);
    save(title, nextContent);

    const beforeCursor = nextContent.slice(0, cursor);
    const lineStart = beforeCursor.lastIndexOf("\n") + 1;
    const lineText = beforeCursor.slice(lineStart);
    const slashMatch = lineText.match(/^\/([^\s]*)$/);

    if (!slashMatch) {
      setSlashMenu(null);
      setSlashSelectedIndex(0);
      return;
    }

    const query = slashMatch[1].toLowerCase();
    const matches = SLASH_COMMANDS.filter((command) =>
      command.label.toLowerCase().includes(query),
    );

    if (!matches.length) {
      setSlashMenu(null);
      setSlashSelectedIndex(0);
      return;
    }

    const slashIndex = cursor - lineText.length;
    setSlashMenu({ index: slashIndex, cursor, matches });
    setSlashSelectedIndex(0);
  }

  function applyMarkdown(prefix, suffix = prefix) {
    const textarea = contentRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    let nextContent;

    if (start !== end) {
      const selected = content.slice(start, end);
      nextContent =
        content.slice(0, start) +
        `${prefix}${selected}${suffix}` +
        content.slice(end);
    } else {
      const placeholder = prefix === "# " ? "Heading" : "text";
      nextContent =
        content.slice(0, start) +
        `${prefix}${placeholder}${suffix}` +
        content.slice(end);
    }

    setContent(nextContent);
    save(title, nextContent);
  }

  function applySlashCommand(command) {
    if (!slashMenu) return;

    const textarea = contentRef.current;
    if (!textarea) return;

    const nextContent =
      content.slice(0, slashMenu.index) +
      command.insert +
      content.slice(slashMenu.cursor);

    setContent(nextContent);
    setSlashMenu(null);
    save(title, nextContent);

    requestAnimationFrame(() => {
      const nextPosition = slashMenu.index + command.insert.length;
      textarea.focus();
      textarea.setSelectionRange(nextPosition, nextPosition);
    });
  }

  function handleContentKeyDown(e) {
    if (!slashMenu) return;

    if (e.key === "Escape") {
      e.preventDefault();
      setSlashMenu(null);
      setSlashSelectedIndex(0);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSlashSelectedIndex((index) =>
        slashMenu.matches.length === 0
          ? 0
          : (index + 1) % slashMenu.matches.length,
      );
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSlashSelectedIndex((index) =>
        slashMenu.matches.length === 0
          ? 0
          : (index - 1 + slashMenu.matches.length) % slashMenu.matches.length,
      );
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      applySlashCommand(
        slashMenu.matches[slashSelectedIndex] || slashMenu.matches[0],
      );
    }
  }

  function exportMarkdown() {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${(title || "note").trim() || "note"}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  const effectiveSaveStatus = vm.isSaving ? "saving" : saveStatus;
  const statusLabel =
    effectiveSaveStatus === "saved"
      ? "Saved"
      : effectiveSaveStatus === "saving"
        ? "Saving..."
        : "Unsaved";
  const lastEdited = getRelativeTime(lastEditedAt || vm.note?.updatedAt);

  const textareaStyle = isExpanded ? { resize: "vertical" } : undefined;

  if (readOnly) {
    return (
      <div className={styles.widget}>
        {displayTitle && (
          <span className={styles.titleDisplay}>{displayTitle}</span>
        )}
        {displayContent ? (
          <div
            className={styles.preview}
            dangerouslySetInnerHTML={{ __html: renderedDisplayHtml }}
          />
        ) : (
          <WidgetEmptyState icon="✎" message="Empty note" />
        )}
        <div className={styles.statsBar}>
          <span className={styles.statText}>{displayWordCount} words</span>
          <span className={styles.statDot}>·</span>
          <span className={styles.statText}>{displayCharCount} chars</span>
          {lastEdited && (
            <>
              <span className={styles.statDot}>·</span>
              <span className={styles.statText}>Edited {lastEdited}</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.widget}>
      <div className={styles.noteHeader}>
        <input
          className={styles.titleInput}
          placeholder="Note title…"
          value={title}
          onChange={handleTitleChange}
        />
        <div className={styles.toolbar}>
          <button
            className={styles.formatButton}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyMarkdown("**", "**");
            }}
            aria-label="Bold"
          >
            B
          </button>
          <button
            className={styles.formatButton}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyMarkdown("*", "*");
            }}
            aria-label="Italic"
          >
            I
          </button>
          <button
            className={styles.formatButton}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyMarkdown("`", "`");
            }}
            aria-label="Code"
          >
            `
          </button>
          <button
            className={styles.formatButton}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyMarkdown("# ", "");
            }}
            aria-label="Header"
          >
            H1
          </button>
        </div>
      </div>
      <div className={styles.editorWrap}>
        <textarea
          ref={contentRef}
          className={styles.contentArea}
          placeholder="Write in Markdown…"
          value={content}
          onChange={handleContentChange}
          onKeyDown={handleContentKeyDown}
          onMouseUp={handleContentResizeEnd}
          onTouchEnd={handleContentResizeEnd}
          onBlur={() => {
            setSlashMenu(null);
            setSlashSelectedIndex(0);
          }}
          style={textareaStyle}
        />
        {slashMenu && (
          <div className={styles.slashMenu}>
            {slashMenu.matches.map((command, index) => (
              <button
                key={command.label}
                type="button"
                className={`${styles.slashItem} ${index === slashSelectedIndex ? styles.slashItemActive : ""}`}
                onMouseEnter={() => setSlashSelectedIndex(index)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applySlashCommand(command);
                }}
              >
                {command.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className={styles.statsBar}>
        <div className={styles.statsLeft}>
          <span className={styles.statText}>{wordCount} words</span>
          <span className={styles.statDot}>·</span>
          <span className={styles.statText}>{charCount} chars</span>
          {lastEdited && (
            <>
              <span className={styles.statDot}>·</span>
              <span className={styles.statText}>Edited {lastEdited}</span>
            </>
          )}
        </div>
        <div className={styles.statsRight}>
          <span
            className={`${styles.saveState} ${
              effectiveSaveStatus === "saved"
                ? styles.saveStateSaved
                : effectiveSaveStatus === "saving"
                  ? styles.saveStateSaving
                  : styles.saveStateUnsaved
            }`}
          >
            {statusLabel}
          </span>
          <button
            type="button"
            className={styles.exportButton}
            onClick={exportMarkdown}
            aria-label="Export markdown"
            title="Export markdown"
          >
            ↓
          </button>
        </div>
      </div>
    </div>
  );
}

export { NoteWidgetView };
