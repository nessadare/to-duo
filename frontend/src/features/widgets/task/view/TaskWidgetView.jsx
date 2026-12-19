import { IconActionButton } from "@/shared/ui/IconActionButton";
import { PillToggleButton } from "@/shared/ui/PillToggleButton";
import { WidgetEmptyState } from "@/shared/ui/WidgetEmptyState";
import { AnimatePresence, motion, Reorder } from "framer-motion";
import { useState } from "react";
import { useTaskWidgetViewModel } from "../viewmodel/useTaskWidgetViewModel";
import styles from "./TaskWidgetView.module.css";

const PRIORITY_COLORS = {
  high: "#ff6f6f",
  medium: "#ffbe55",
  low: "#5d5e5e",
};

const RECURRENCE_LABELS = {
  daily: "Daily",
  weekly: "Weekly",
};

function startOfDay(date) {
  const local = new Date(date);
  local.setHours(0, 0, 0, 0);
  return local;
}

function parseDueDate(dueDate) {
  if (!dueDate) return null;
  const parsed = new Date(dueDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toInputDateValue(dueDate) {
  const parsed = parseDueDate(dueDate);
  if (!parsed) return "";
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromInputDateValue(value) {
  if (!value) return null;
  return new Date(`${value}T00:00:00`).toISOString();
}

function isOverdue(dueDate) {
  const parsed = parseDueDate(dueDate);
  if (!parsed) return false;
  return startOfDay(parsed) < startOfDay(new Date());
}

function formatDueLabel(dueDate) {
  const parsed = parseDueDate(dueDate);
  if (!parsed) return "Set due";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatDueTitle(dueDate) {
  const parsed = parseDueDate(dueDate);
  if (!parsed) return "Set due date";
  return `Due: ${parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function DateButton({
  dueDate,
  onSetDueDate,
  showLabel = true,
  suppressOverdue = false,
  readOnly = false,
}) {
  const overdue = isOverdue(dueDate);
  const showOverdue = overdue && !suppressOverdue;

  return (
    <div className={styles.dateButtonWrap} title={formatDueTitle(dueDate)}>
      <input
        type="date"
        className={styles.dateInputOverlay}
        value={toInputDateValue(dueDate)}
        onChange={(e) => onSetDueDate(fromInputDateValue(e.target.value))}
        onPointerDown={(e) => e.stopPropagation()}
        title="Set due date"
        disabled={readOnly}
      />
      <button
        type="button"
        className={`${styles.actionBtn} ${styles.dateActionBtn}`}
        tabIndex={-1}
      >
        <span aria-hidden="true">◷</span>
        {showLabel && (
          <span
            className={showOverdue ? styles.dateLabelOverdue : styles.dateLabel}
          >
            {formatDueLabel(dueDate)}
          </span>
        )}
      </button>
    </div>
  );
}

function ProgressBar({ percent }) {
  return (
    <div className={styles.progressBar} data-testid="progress-bar">
      <div
        className={styles.progressFill}
        style={{ width: `${percent}%` }}
        data-testid="progress-fill"
      />
    </div>
  );
}

function SubtaskRow({ subtask, readOnly, onToggleDone, onDelete }) {
  const canToggle = true;

  return (
    <div className={styles.subtaskRow}>
      <input
        type="checkbox"
        className={styles.subtaskCheckbox}
        checked={subtask.done}
        disabled={!canToggle}
        aria-label={`Subtask: ${subtask.text}`}
        onChange={() => onToggleDone(subtask.id, subtask.done)}
      />
      <span
        className={subtask.done ? styles.subtaskTextDone : styles.subtaskText}
      >
        {subtask.text}
      </span>
      {!readOnly && (
        <IconActionButton
          className={`${styles.iconBtn} ${styles.subtaskDeleteBtn}`}
          onClick={() => onDelete(subtask.id)}
          destructive
          aria-label={`Delete subtask "${subtask.text}"`}
        >
          ×
        </IconActionButton>
      )}
    </div>
  );
}

function TaskRow({
  task,
  readOnly,
  onToggleDone,
  onCyclePriority,
  onCycleRecurrence,
  onUpdateTask,
  onDeleteTask,
  onCreateSubtask,
  onToggleSubtaskDone,
  onDeleteSubtask,
  isExpanded,
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [editText, setEditText] = useState(task.text);
  const [noteDraft, setNoteDraft] = useState(task.note || "");
  const [subtaskText, setSubtaskText] = useState("");

  function handleSaveEdit() {
    const trimmed = editText.trim();
    if (trimmed && trimmed !== task.text) {
      onUpdateTask(task.id, { text: trimmed });
    }
    setEditing(false);
  }

  function handleSaveNote() {
    const trimmed = noteDraft.trim();
    onUpdateTask(task.id, { note: trimmed || null });
    setEditingNote(false);
  }

  function handleCyclePriority() {
    onCyclePriority(task.id, task.priority || null);
  }

  function handleSetDueDate(nextDueDate) {
    Promise.resolve(onUpdateTask(task.id, { dueDate: nextDueDate })).catch(
      (error) => {
        console.error("Task due date update failed", {
          taskId: task.id,
          nextDueDate,
          error,
        });
      },
    );
  }

  function handleCycleRecurrence() {
    Promise.resolve(onCycleRecurrence(task.id, task.recurrence)).catch(
      (error) => {
        console.error("Task recurrence update failed", {
          taskId: task.id,
          currentRecurrence: task.recurrence,
          error,
        });
      },
    );
  }

  function handleAddSubtask(e) {
    e.preventDefault();
    const trimmed = subtaskText.trim();
    if (!trimmed) return;
    onCreateSubtask(task.id, trimmed);
    setSubtaskText("");
  }

  const hasSubtasks = task.subtasks && task.subtasks.length > 0;
  const overdue = isOverdue(task.dueDate);
  const canToggle = true;
  const hasNote = Boolean(task.note && task.note.trim());

  function handleToggleNoteEditor() {
    if (editingNote) {
      handleSaveNote();
      return;
    }

    setNoteDraft(task.note || "");
    setEditingNote(true);
  }

  return (
    <div
      className={`${styles.taskBlock} ${overdue && !task.done ? styles.taskBlockOverdue : ""}`}
      data-overdue={overdue && !task.done ? "true" : "false"}
      onMouseEnter={() => !readOnly && setHovered(true)}
      onMouseLeave={() => !readOnly && setHovered(false)}
    >
      <div
        className={`${styles.taskRow} ${task.done ? styles.taskRowDone : ""}`}
      >
        {!readOnly && (
          <button
            type="button"
            className={`${styles.dragHandle} ${hovered ? styles.dragHandleVisible : ""}`}
            aria-label="Drag task"
            title="Drag to reorder"
          >
            ⋮⋮
          </button>
        )}

        <input
          type="checkbox"
          className={styles.checkbox}
          checked={task.done}
          disabled={!canToggle}
          aria-label={`Mark "${task.text}" as ${task.done ? "incomplete" : "complete"}`}
          onChange={() => onToggleDone(task.id, task.done)}
        />

        {editing ? (
          isExpanded ? (
            <textarea
              className={`${styles.editInput} ${styles.editInputExpanded}`}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onBlur={handleSaveEdit}
              rows={2}
              autoFocus
            />
          ) : (
            <input
              className={styles.editInput}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onBlur={handleSaveEdit}
              onKeyDown={(e) => e.key === "Enter" && handleSaveEdit()}
              autoFocus
            />
          )
        ) : (
          <span
            className={task.done ? styles.taskTextDone : styles.taskText}
            onDoubleClick={() => {
              if (readOnly) return;
              setEditText(task.text);
              setEditing(true);
            }}
          >
            {task.text}
          </span>
        )}

        <div className={styles.hoverActions}>
          {(hasSubtasks || !readOnly) && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.alwaysVisibleAction}`}
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? "Collapse subtasks" : "Expand subtasks"}
            >
              {expanded ? "▲" : "▼"}
            </button>
          )}

          {!readOnly && (
            <>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.recurrenceBadge} ${styles.secondaryAction}`}
                onClick={handleCycleRecurrence}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Recurrence: ${task.recurrence || "none"}`}
                disabled={readOnly}
              >
                {RECURRENCE_LABELS[task.recurrence] || "Repeat"}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.secondaryAction}`}
                style={{ color: PRIORITY_COLORS[task.priority || "low"] }}
                onClick={handleCyclePriority}
                aria-label={`Priority: ${task.priority || "none"}`}
              >
                !
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.secondaryAction} ${hasNote ? styles.noteActionHasNote : ""} ${editingNote ? styles.noteActionActive : ""}`}
                onClick={handleToggleNoteEditor}
                title="Toggle task note"
                aria-label="Toggle task note"
              >
                ✎
              </button>
            </>
          )}

          <DateButton
            dueDate={task.dueDate}
            onSetDueDate={handleSetDueDate}
            suppressOverdue={task.done}
            readOnly={readOnly}
          />

          {!readOnly && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.secondaryAction} ${styles.deleteAction}`}
              onClick={() => onDeleteTask(task.id)}
              aria-label={`Delete task "${task.text}"`}
            >
              X
            </button>
          )}
        </div>
      </div>

      {editingNote && !readOnly && (
        <textarea
          className={styles.noteArea}
          placeholder="Note..."
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          onBlur={handleSaveNote}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              handleSaveNote();
            }
          }}
          rows={2}
        />
      )}

      {task.note && !editingNote && (
        <div className={styles.noteDisplay}>{task.note}</div>
      )}

      <AnimatePresence>
        {expanded && (
          <motion.div
            className={styles.subtaskArea}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {task.subtasks?.map((subtask) => (
              <SubtaskRow
                key={subtask.id}
                subtask={subtask}
                readOnly={readOnly}
                onToggleDone={onToggleSubtaskDone}
                onDelete={onDeleteSubtask}
              />
            ))}
            {!readOnly && (
              <form onSubmit={handleAddSubtask}>
                <input
                  className={styles.addInput}
                  placeholder="Add a subtask…"
                  value={subtaskText}
                  onChange={(e) => setSubtaskText(e.target.value)}
                />
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TaskWidgetView({ widget, readOnly }) {
  const vm = useTaskWidgetViewModel(widget.id);
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskToday, setNewTaskToday] = useState(false);
  const [newTaskDueDate, setNewTaskDueDate] = useState(null);
  const [addError, setAddError] = useState("");
  const isExpanded = Boolean(widget?.isExpanded);

  if (vm.isLoading) return null;

  async function handleAddTask(e) {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) {
      setAddError("Task text is required.");
      return;
    }
    setAddError("");
    const payload = { text: trimmed, today: newTaskToday };
    if (newTaskDueDate) payload.dueDate = newTaskDueDate;

    try {
      await vm.createTask(payload);
      setNewTaskText("");
      setNewTaskToday(false);
      setNewTaskDueDate(null);
    } catch {
      setAddError("Could not add task. Please try again.");
      // Keep input values when creation fails so the user can retry.
    }
  }

  return (
    <div className={styles.widget}>
      {!readOnly && vm.tasks.some((task) => task.done) && (
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.clearCompletedBtn}
            onClick={vm.clearCompleted}
          >
            Clear completed
          </button>
        </div>
      )}

      {vm.tasks.length > 0 && (
        <div className={styles.progressRow}>
          <div className={styles.progressMain}>
            <ProgressBar percent={vm.progress.percent} />
          </div>
          <span className={styles.progressText}>
            {vm.progress.done}/{vm.progress.total}
          </span>
        </div>
      )}

      <Reorder.Group
        as="div"
        axis="y"
        values={vm.tasks}
        onReorder={vm.setTaskOrder}
      >
        {vm.tasks.map((task) => (
          <Reorder.Item
            as="div"
            key={task.id}
            value={task}
            dragListener={!readOnly}
            onDragEnd={vm.persistReorder}
          >
            <TaskRow
              task={task}
              readOnly={readOnly}
              onToggleDone={vm.toggleDone}
              onCyclePriority={vm.cyclePriority}
              onCycleRecurrence={vm.cycleRecurrence}
              onUpdateTask={vm.updateTask}
              onDeleteTask={vm.deleteTask}
              onCreateSubtask={vm.createSubtask}
              onToggleSubtaskDone={vm.toggleSubtaskDone}
              onDeleteSubtask={vm.deleteSubtask}
              isExpanded={isExpanded}
            />
          </Reorder.Item>
        ))}
      </Reorder.Group>

      {vm.tasks.length === 0 && (
        <WidgetEmptyState
          icon="✓"
          message={
            readOnly ? "No tasks" : "Add your first task to get started."
          }
        />
      )}

      {!readOnly && (
        <form onSubmit={handleAddTask}>
          <div className={styles.addRow}>
            {isExpanded ? (
              <textarea
                className={`${styles.addInput} ${styles.addInputExpanded}`}
                placeholder="Add a task…"
                value={newTaskText}
                onChange={(e) => {
                  setNewTaskText(e.target.value);
                  if (addError) setAddError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleAddTask(e);
                  }
                }}
                rows={2}
              />
            ) : (
              <input
                className={styles.addInput}
                placeholder="Add a task…"
                value={newTaskText}
                onChange={(e) => {
                  setNewTaskText(e.target.value);
                  if (addError) setAddError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTask(e);
                  }
                }}
              />
            )}
            <DateButton
              dueDate={newTaskDueDate}
              onSetDueDate={setNewTaskDueDate}
              showLabel={false}
            />
            <PillToggleButton
              active={newTaskToday}
              onClick={() => setNewTaskToday((current) => !current)}
              aria-pressed={newTaskToday}
              className={styles.todayToggle}
            >
              Today
            </PillToggleButton>
          </div>
          {addError && <p className={styles.addError}>{addError}</p>}
        </form>
      )}
    </div>
  );
}

export { TaskWidgetView };
