import styles from "./TagChip.module.css";

function TagChip({ tag, active = false, onClick, xs = false }) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${active ? styles.active : ""} ${xs ? styles.xs : ""}`}
      onClick={onClick}
      aria-pressed={active}
    >
      {tag}
    </button>
  );
}

export { TagChip };
