import { WIDGET_REGISTRY } from "@/shared/constants/widgets";
import { WidgetBadge } from "./WidgetBadge";
import styles from "./WidgetHeader.module.css";

function WidgetHeader({
  widget,
  variant = "dashboard",
  actions = null,
  onBadgeClick,
  onUpdateWidget
}) {
  const meta = WIDGET_REGISTRY[widget.type];
  if (!meta) return null;

  if (variant === "dashboard") {
    return (
      <div className={styles.stack}>
        <WidgetBadge
          type={widget.type}
          title={widget.title || null}
          widgetId={widget.id}
          onClick={null}
          onUpdateWidget={null}
        />
        {/* <span className={styles.divider} /> */}
      </div>
    );
  }

  return (
    <div className={`${styles.header} ${styles.headerOverlay}`}>
      <WidgetBadge
        type={widget.type}
        title={widget.title || null}
        widgetId={widget.id}
        onClick={onBadgeClick}
        onUpdateWidget={onUpdateWidget}
      />
      <div className={styles.actions}>{actions}</div>
    </div>
  );
}

export { WidgetHeader };
