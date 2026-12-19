import {
  EMPTY_TILE_EMOJI,
  TILE_COLORS,
  TILE_EMOJIS,
  TILE_SIZES,
} from "@/shared/constants/tileSizes";
import { TagChip } from "@/shared/ui/TagChip";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ConfirmModal } from "./ConfirmModal";
import styles from "./TileEditMenu.module.css";

function TileEditMenu({ tile, onClose, onUpdate, onDelete, availableTags }) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSizePicker, setShowSizePicker] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(tile.title);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  function handleSaveTitle() {
    const trimmed = titleInput.trim();
    if (!trimmed) return;
    onUpdate?.({ title: trimmed });
    setEditingTitle(false);
  }

  function handleTagToggle(tag, active) {
    const current = tile.tags ?? [];
    const next = active
      ? current.filter((entry) => entry !== tag)
      : [...current, tag];
    onUpdate?.({ tags: next });
  }

  return (
    <motion.div
      className={styles.container}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      data-testid="tile-edit-menu"
    >
      <button
        type="button"
        className={styles.closeButton}
        onClick={onClose}
        aria-label="Close edit menu"
      >
        ✕
      </button>

      <div className={styles.section}>
        <label className={styles.label}>TILE NAME</label>
        {editingTitle ? (
          <input
            autoFocus
            className={styles.input}
            value={titleInput}
            onChange={(event) => setTitleInput(event.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(event) => event.key === "Enter" && handleSaveTitle()}
            data-testid="tile-title-input"
          />
        ) : (
          <button
            type="button"
            className={styles.titleDisplay}
            onClick={() => setEditingTitle(true)}
            data-testid="tile-title-display"
          >
            <span>{tile.title}</span>
            <span className={styles.editIcon}>✎</span>
          </button>
        )}
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.pickerButton}
          onClick={() => setShowColorPicker((value) => !value)}
        >
          <span>COLOR</span>
          <span
            className={styles.colorPreview}
            style={{ background: tile.color }}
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
              {TILE_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`${styles.colorOption} ${tile.color === color.value ? styles.colorOptionSelected : ""}`}
                  style={{ background: color.value }}
                  title={color.name}
                  onClick={() => {
                    onUpdate?.({ color: color.value });
                    setShowColorPicker(false);
                  }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.pickerButton}
          onClick={() => setShowEmojiPicker((value) => !value)}
        >
          <span>ICON</span>
          <span>{tile.emoji || EMPTY_TILE_EMOJI}</span>
        </button>
        <AnimatePresence>
          {showEmojiPicker && (
            <motion.div
              className={styles.emojiGrid}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              {TILE_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`${styles.emojiOption} ${tile.emoji === emoji ? styles.emojiOptionSelected : ""}`}
                  onClick={() => {
                    onUpdate?.({ emoji });
                    setShowEmojiPicker(false);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.pickerButton}
          onClick={() => setShowSizePicker((value) => !value)}
        >
          <span>SIZE</span>
          <span className={styles.sizeHint}>
            {tile.w}×{tile.h}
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
                  className={`${styles.sizeOption} ${tile.w === size.w && tile.h === size.h ? styles.sizeOptionSelected : ""}`}
                  onClick={() => {
                    onUpdate?.({ w: size.w, h: size.h });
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

      <div className={styles.section}>
        <label className={styles.label}>TAGS</label>
        <div className={styles.tagsContainer}>
          {availableTags.map((tag) => {
            const active = tile.tags?.includes(tag);
            return (
              <TagChip
                key={tag}
                tag={tag}
                xs
                active={active}
                onClick={() => handleTagToggle(tag, active)}
              />
            );
          })}
        </div>
      </div>

      <div className={styles.divider} />

      <button
        type="button"
        className={styles.actionButton}
        onClick={() => onUpdate?.({ pinned: !tile.pinned })}
      >
        <span>{tile.pinned ? "◆" : "◇"}</span>
        <span>{tile.pinned ? "UNPIN TILE" : "PIN TILE"}</span>
      </button>

      <button
        type="button"
        className={`${styles.actionButton} ${styles.deleteButton}`}
        onClick={() => setShowDeleteConfirm(true)}
      >
        <span>🗑</span>
        <span>DELETE TILE</span>
      </button>

      <p className={styles.footerNote}>Changes saved automatically.</p>

      <ConfirmModal
        open={showDeleteConfirm}
        title="Delete tile?"
        message={`Delete "${tile.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          setShowDeleteConfirm(false);
          onDelete?.();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </motion.div>
  );
}

export { TileEditMenu };
