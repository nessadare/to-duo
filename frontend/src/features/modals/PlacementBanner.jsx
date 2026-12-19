import { useDragContext } from "@/contexts/DragContext";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./PlacementBanner.module.css";

function PlacementBanner() {
  const { isDragging } = useDragContext();

  return (
    <AnimatePresence>
      {isDragging ? (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          className={styles.wrap}
        >
          <div className={styles.banner}>
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className={styles.icon}
            >
              ✦
            </motion.span>
            <span className={styles.text}>Drop onto a tile to place</span>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export { PlacementBanner };
