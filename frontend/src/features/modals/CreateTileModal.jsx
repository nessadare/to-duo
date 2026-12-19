import {
  DEFAULT_TILE_COLOR,
  DEFAULT_TILE_EMOJI,
  DEFAULT_TILE_PINNED,
  DEFAULT_TILE_SIZE_KEY,
  EMPTY_TILE_EMOJI,
  TILE_COLORS,
  TILE_EMOJIS,
  TILE_SIZES,
} from "@/shared/constants/tileSizes";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./CreateTileModal.module.css";

function CreateTileModal({ open, onClose, onSubmit, availableTags = [] }) {
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [emoji, setEmoji] = useState(DEFAULT_TILE_EMOJI);
  const [color, setColor] = useState(DEFAULT_TILE_COLOR);
  const [pinned, setPinned] = useState(DEFAULT_TILE_PINNED);
  const [sizeKey, setSizeKey] = useState(DEFAULT_TILE_SIZE_KEY);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSizePicker, setShowSizePicker] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  // Scroll lock & focus restoration
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousActive = document.activeElement;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousActive && previousActive.focus) {
        previousActive.focus();
      }
    };
  }, [open]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // Click outside suggestions closes them
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target) &&
        inputRef.current &&
        !inputRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function resetForm() {
    setTitle("");
    setTags([]);
    setTagInput("");
    setEmoji(DEFAULT_TILE_EMOJI);
    setColor(DEFAULT_TILE_COLOR);
    setPinned(DEFAULT_TILE_PINNED);
    setSizeKey(DEFAULT_TILE_SIZE_KEY);
    setSubmitError("");
    setShowColorPicker(false);
    setShowEmojiPicker(false);
    setShowSizePicker(false);
  }

  // Filter suggestions: tags not yet selected and match the current input (case‑insensitive)
  const suggestions = useMemo(() => {
    if (!tagInput.trim()) return [];
    const lowerInput = tagInput.trim().toLowerCase();
    return availableTags
      .filter(
        (tag) => tag.toLowerCase().includes(lowerInput) && !tags.includes(tag),
      )
      .slice(0, 10);
  }, [availableTags, tags, tagInput]);

  function addTag(tag) {
    const trimmed = tag.trim();
    if (!trimmed) return;
    if (tags.includes(trimmed)) return;
    setTags((prev) => [...prev, trimmed]);
    setTagInput("");
    setShowSuggestions(false);
    setSubmitError("");
  }

  function removeTag(tagToRemove) {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  }

  function handleTagInputKeyDown(event) {
    const value = tagInput.trim();
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (value) {
        addTag(value);
      }
    } else if (event.key === "Backspace" && !tagInput && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  }

  const selectedSize = TILE_SIZES[sizeKey] ||
    TILE_SIZES[DEFAULT_TILE_SIZE_KEY] || { w: 1, h: 1 };

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setSubmitError("Please enter a title");
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    try {
      await onSubmit?.({
        title: trimmedTitle,
        emoji: emoji.trim() || DEFAULT_TILE_EMOJI,
        color: color || DEFAULT_TILE_COLOR,
        tags: tags,
        pinned: pinned,
        w: selectedSize.w,
        h: selectedSize.h,
      });
      resetForm();
      onClose?.();
    } catch (err) {
      setSubmitError(err?.message || "Failed to create tile");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          data-testid="create-tile-modal-backdrop"
        >
          <motion.div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-tile-title"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(event) => event.stopPropagation()}
            data-testid="create-tile-modal"
          >
            <h3 id="create-tile-title" className={styles.title}>
              Create tile
            </h3>

            <form className={styles.form} onSubmit={handleSubmit}>
              <label className={styles.label}>
                <span>Title</span>
                <input
                  autoFocus
                  className={styles.input}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Tile title"
                  aria-invalid={!!submitError}
                />
              </label>

              {/* Tags with autocomplete */}
              <label className={styles.label}>
                <span>Tags</span>
                <div className={styles.tagInputWrapper}>
                  <div className={styles.tagChips}>
                    {tags.map((tag) => (
                      <span key={tag} className={styles.tagChip}>
                        {tag}
                        <button
                          type="button"
                          className={styles.tagRemove}
                          onClick={() => removeTag(tag)}
                          aria-label={`Remove tag ${tag}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      ref={inputRef}
                      className={styles.tagInput}
                      value={tagInput}
                      onChange={(e) => {
                        setTagInput(e.target.value);
                        setShowSuggestions(true);
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      onKeyDown={handleTagInputKeyDown}
                      placeholder={
                        tags.length === 0 ? "Type tag and press Enter" : ""
                      }
                    />
                  </div>
                  {showSuggestions && suggestions.length > 0 && (
                    <div
                      ref={suggestionsRef}
                      className={styles.suggestions}
                      role="listbox"
                    >
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          className={styles.suggestionItem}
                          onClick={() => addTag(suggestion)}
                          role="option"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </label>

              {/* Color Picker */}
              <div className={styles.section}>
                <button
                  type="button"
                  className={styles.pickerButton}
                  onClick={() => setShowColorPicker((v) => !v)}
                >
                  <span>COLOR</span>
                  <span
                    className={styles.colorPreview}
                    style={{ background: color }}
                  />
                </button>
                <AnimatePresence>
                  {showColorPicker && (
                    <motion.div
                      className={styles.colorGrid}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                    >
                      {TILE_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          className={`${styles.colorOption} ${color === c.value ? styles.colorOptionSelected : ""}`}
                          style={{ background: c.value }}
                          title={c.name}
                          onClick={() => {
                            setColor(c.value);
                            setShowColorPicker(false);
                          }}
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Emoji Picker */}
              <div className={styles.section}>
                <button
                  type="button"
                  className={styles.pickerButton}
                  onClick={() => setShowEmojiPicker((v) => !v)}
                >
                  <span>ICON</span>
                  <span>{emoji || EMPTY_TILE_EMOJI}</span>
                </button>
                <AnimatePresence>
                  {showEmojiPicker && (
                    <motion.div
                      className={styles.emojiGrid}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                    >
                      {TILE_EMOJIS.map((e) => (
                        <button
                          key={e}
                          type="button"
                          className={`${styles.emojiOption} ${emoji === e ? styles.emojiOptionSelected : ""}`}
                          onClick={() => {
                            setEmoji(e);
                            setShowEmojiPicker(false);
                          }}
                        >
                          {e}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Size Picker */}
              <div className={styles.section}>
                <button
                  type="button"
                  className={styles.pickerButton}
                  onClick={() => setShowSizePicker((v) => !v)}
                >
                  <span>SIZE</span>
                  <span className={styles.sizeHint}>
                    {selectedSize.w}×{selectedSize.h}
                  </span>
                </button>
                <AnimatePresence>
                  {showSizePicker && (
                    <motion.div
                      className={styles.sizeGrid}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                    >
                      {Object.entries(TILE_SIZES).map(([key, size]) => (
                        <button
                          key={key}
                          type="button"
                          className={`${styles.sizeOption} ${sizeKey === key ? styles.sizeOptionSelected : ""}`}
                          onClick={() => {
                            setSizeKey(key);
                            setShowSizePicker(false);
                          }}
                        >
                          {size.label}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Pin checkbox */}
              <div className={styles.row}>
                <label className={styles.labelCheckbox}>
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                  />
                  <span>Pin tile</span>
                </label>
              </div>

              {submitError && (
                <p className={styles.error} role="alert">
                  {submitError}
                </p>
              )}

              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={onClose}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Creating…" : "Create tile"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { CreateTileModal };
