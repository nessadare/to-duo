import styles from "./WidgetEmptyState.module.css";


function WidgetEmptyState({ icon = "⊕", message }) {
  return (
    <div className={styles.empty}>
      <span className={styles.icon}>{icon}</span>
      <p>{message}</p>
    </div>
  );
}

export { WidgetEmptyState };
