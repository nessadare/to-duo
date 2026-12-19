import { IconActionButton } from "@/shared/ui/IconActionButton";
import { PillToggleButton } from "@/shared/ui/PillToggleButton";
import { WidgetEmptyState } from "@/shared/ui/WidgetEmptyState";
import { useState } from "react";
import { useCalendarWidgetViewModel } from "../viewmodel/useCalendarWidgetViewModel";
import styles from "./CalendarWidgetView.module.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return (
    d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }) +
    " " +
    d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })
  );
}

function toDayKey(dateInput) {
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function monthLabel(date) {
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function EventRow({ event, readOnly, onDelete }) {
  return (
    <div className={styles.eventRow}>
      <div
        className={styles.colorDot}
        style={{ background: event.color || "var(--color-gold)" }}
      />
      <div className={styles.info}>
        <span className={styles.eventTitle}>{event.title}</span>
        <span className={styles.time}>
          {formatTime(event.startAt)} – {formatTime(event.endAt)}
        </span>
        {event.location && (
          <span className={styles.location}>{event.location}</span>
        )}
      </div>
      {!readOnly && (
        <IconActionButton
          className={styles.deleteBtn}
          destructive
          onClick={() => onDelete(event.id)}
          aria-label={`Delete event "${event.title}"`}
        >
          ×
        </IconActionButton>
      )}
    </div>
  );
}

function CalendarWidgetView({ widget, readOnly }) {
  const vm = useCalendarWidgetViewModel(widget.id);
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [addError, setAddError] = useState("");
  const [viewMode, setViewMode] = useState("month");
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    toDayKey(new Date()),
  );

  if (vm.isLoading) return null;

  const eventsByDay = vm.events.reduce((acc, event) => {
    const key = toDayKey(event.startAt);
    if (!acc.has(key)) acc.set(key, []);
    acc.get(key).push(event);
    return acc;
  }, new Map());

  for (const dayEvents of eventsByDay.values()) {
    dayEvents.sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    );
  }

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const monthStart = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingEmpties = monthStart.getDay();
  const selectedDayEvents = eventsByDay.get(selectedDayKey) ?? [];

  async function handleAdd(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !startAt || !endAt) {
      setAddError("Title, start, and end time are required.");
      return;
    }

    const startDate = new Date(startAt);
    const endDate = new Date(endAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setAddError("Enter valid start and end dates.");
      return;
    }

    if (endDate <= startDate) {
      setAddError("End time must be after start time.");
      return;
    }

    setAddError("");

    try {
      await vm.createEvent({
        title: trimmed,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
      });
      setTitle("");
      setStartAt("");
      setEndAt("");
    } catch {
      setAddError("Could not add event. Please try again.");
      // Keep values when add fails so the user can retry.
    }
  }

  function goPrevMonth() {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() - 1, 1),
    );
  }

  function goNextMonth() {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + 1, 1),
    );
  }

  function goToday() {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDayKey(toDayKey(now));
  }

  return (
    <div className={styles.widget}>
      <div className={styles.viewModeBar}>
        <div className={styles.viewModeGroup}>
          <PillToggleButton
            active={viewMode === "list"}
            className={styles.viewModeBtn}
            onClick={() => setViewMode("list")}
          >
            List
          </PillToggleButton>
          <PillToggleButton
            active={viewMode === "month"}
            className={styles.viewModeBtn}
            onClick={() => setViewMode("month")}
          >
            Month
          </PillToggleButton>
        </div>
      </div>

      {viewMode === "list" && (
        <>
          {vm.events.length === 0 && readOnly && (
            <WidgetEmptyState icon="◷" message="No events" />
          )}

          {vm.events.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              readOnly={readOnly}
              onDelete={vm.deleteEvent}
            />
          ))}
        </>
      )}

      {viewMode === "month" && (
        <>
          <div className={styles.calendarHeader}>
            <button
              type="button"
              className={styles.navBtn}
              onClick={goPrevMonth}
              aria-label="Previous month"
            >
              ‹
            </button>
            <span className={styles.monthLabel}>
              {monthLabel(visibleMonth)}
            </span>
            <button
              type="button"
              className={styles.navBtn}
              onClick={goNextMonth}
              aria-label="Next month"
            >
              ›
            </button>
            <button type="button" className={styles.todayBtn} onClick={goToday}>
              Today
            </button>
          </div>

          <div className={styles.weekdaysGrid}>
            {WEEKDAYS.map((day) => (
              <span key={day} className={styles.weekdayCell}>
                {day[0]}
              </span>
            ))}
          </div>

          <div className={styles.daysGrid}>
            {Array.from({ length: leadingEmpties }).map((_, index) => (
              <span key={`empty-${index}`} className={styles.emptyCell} />
            ))}
            {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(
              (dayNum) => {
                const dayDate = new Date(year, month, dayNum);
                const dayKey = toDayKey(dayDate);
                const dayEvents = eventsByDay.get(dayKey) ?? [];
                const isToday = dayKey === toDayKey(new Date());
                const isSelected = dayKey === selectedDayKey;

                return (
                  <button
                    key={dayKey}
                    type="button"
                    className={styles.dayCell}
                    data-today={isToday}
                    data-selected={isSelected}
                    onClick={() => setSelectedDayKey(dayKey)}
                    aria-label={`Select ${dayDate.toDateString()}`}
                  >
                    <span className={styles.dayNumber}>{dayNum}</span>
                    <span className={styles.dayDots}>
                      {dayEvents.slice(0, 3).map((event) => (
                        <span
                          key={event.id}
                          className={styles.dayDot}
                          style={{
                            background: event.color || "var(--color-gold)",
                          }}
                        />
                      ))}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          <div className={styles.dayPanel}>
            <div className={styles.dayPanelHeader}>
              <span className={styles.dayPanelTitle}>
                {new Date(`${selectedDayKey}T00:00:00`).toLocaleDateString(
                  undefined,
                  {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  },
                )}
              </span>
            </div>
            {selectedDayEvents.length === 0 && (
              <WidgetEmptyState icon="○" message="Nothing here yet." />
            )}
            {selectedDayEvents.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                readOnly={readOnly}
                onDelete={vm.deleteEvent}
              />
            ))}
          </div>
        </>
      )}

      {!readOnly && (
        <form className={styles.addForm} onSubmit={handleAdd}>
          <input
            className={styles.addInput}
            placeholder="Event title…"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (addError) setAddError("");
            }}
          />
          <div className={styles.addRow}>
            <input
              className={styles.dateInput}
              type="datetime-local"
              value={startAt}
              onChange={(e) => {
                setStartAt(e.target.value);
                if (addError) setAddError("");
              }}
              aria-label="Start date and time"
            />
            <input
              className={styles.dateInput}
              type="datetime-local"
              value={endAt}
              onChange={(e) => {
                setEndAt(e.target.value);
                if (addError) setAddError("");
              }}
              aria-label="End date and time"
            />
          </div>
          <button
            className={styles.submitBtn}
            type="submit"
            disabled={!title.trim() || !startAt || !endAt}
          >
            Add event
          </button>
          {addError && <p className={styles.addError}>{addError}</p>}
        </form>
      )}
    </div>
  );
}

export { CalendarWidgetView };
