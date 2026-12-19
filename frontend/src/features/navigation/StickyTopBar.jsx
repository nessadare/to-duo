import { LensesView } from "@/features/lenses/LensesView";
import { BAR_HEIGHT } from "@/shared/constants/uiConstants";
import styles from "./StickyTopBar.module.css";

function StickyTopBar({ tiles = [] }) {
  return (
    <header
      className={styles.wrapper}
      style={{ height: `${BAR_HEIGHT}px`, minHeight: `${BAR_HEIGHT}px` }}
      aria-label="Top navigation"
    >
      <div className={styles.left}>
        <div className={styles.brand}>TOUT</div>
      </div>

      <div className={styles.center}>
        <LensesView tiles={tiles} />
      </div>

      <div className={styles.right}>
        <button
          type="button"
          className={styles.button}
          onClick={() => console.log("Insights clicked")}
        >
          Insights
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => console.log("Settings clicked")}
        >
          Settings
        </button>
      </div>
    </header>
  );
}

export { StickyTopBar };
