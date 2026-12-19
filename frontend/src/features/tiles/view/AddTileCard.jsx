import { motion } from "framer-motion";
import styles from "./AddTileCard.module.css";

function AddTileCard({ rect, onCreate }) {
  function handleClick() {
    onCreate({ title: "New Tile" });
  }

  return (
    <motion.div
      className={styles.card}
      style={{ position: "absolute" }}
      animate={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
      onClick={handleClick}
      data-testid="add-tile-card"
    >
      <span className={styles.icon}>+</span>
      <div className={styles.textGroup}>
        <span className={styles.label}>NEW TILE</span>
        <span className={styles.subLabel}>Click or drag widget</span>
      </div>
    </motion.div>
  );
}

export { AddTileCard };
