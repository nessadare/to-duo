import { CalendarWidgetView } from "../../widgets/calendar/view/CalendarWidgetView";
import { MediaGridWidgetView } from "../../widgets/mediagrid/view/MediaGridWidgetView";
import { NoteWidgetView } from "../../widgets/note/view/NoteWidgetView";
import { ResourceWidgetView } from "../../widgets/resource/view/ResourceWidgetView";
import { TaskWidgetView } from "../../widgets/task/view/TaskWidgetView";
import styles from "./WidgetRenderer.module.css";

const WIDGET_VIEWS = {
  task: TaskWidgetView,
  resource: ResourceWidgetView,
  note: NoteWidgetView,
  calendar: CalendarWidgetView,
  mediagrid: MediaGridWidgetView,
};

const WIDGET_FRAME_VARIANT = {
  task: "boxed",
  resource: "boxed",
  mediagrid: "boxed",
  note: "borderless",
  calendar: "borderless",
};

function isInteractiveTarget(target) {
  return Boolean(
    target?.closest(
      'button, input, textarea, select, a, [role="button"], [contenteditable="true"]',
    ),
  );
}

function WidgetRenderer({
  widget,
  readOnly,
  onUpdateWidget = null,
  isExpanded = false,
}) {
  const View = WIDGET_VIEWS[widget.type];
  if (!View) return null;
  const frameVariant = WIDGET_FRAME_VARIANT[widget.type] || "boxed";

  return (
    <section
      className={`${styles.widgetFrame} ${frameVariant === "borderless" ? styles.borderless : styles.boxed}`}
      onClick={(event) => {
        if (isInteractiveTarget(event.target)) {
          event.stopPropagation();
        }
      }}
    >
      <View
        widget={widget}
        readOnly={readOnly}
        isExpanded={isExpanded}
        onUpdateWidgetData={onUpdateWidget}
      />
    </section>
  );
}

export { WidgetRenderer };
