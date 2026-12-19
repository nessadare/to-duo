import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useClearCompletedTasks,
  useCreateSubtask,
  useCreateTask,
  useDeleteSubtask,
  useDeleteTask,
  useReorderTasks,
  useTasks,
  useUpdateSubtask,
  useUpdateTask,
} from "../model/task.queries";
import {
  getProgress,
  nextPriority,
  nextRecurrence,
  sortByOrder,
} from "../model/task.selectors";

function useTaskWidgetViewModel(widgetId) {
  const { data, isLoading } = useTasks(widgetId);
  const createTaskMutation = useCreateTask(widgetId);
  const updateTaskMutation = useUpdateTask(widgetId);
  const deleteTaskMutation = useDeleteTask(widgetId);
  const reorderMutation = useReorderTasks(widgetId);
  const clearCompletedMutation = useClearCompletedTasks(widgetId);
  const createSubtaskMutation = useCreateSubtask(widgetId);
  const updateSubtaskMutation = useUpdateSubtask(widgetId);
  const deleteSubtaskMutation = useDeleteSubtask(widgetId);

  const rawTasks = data?.tasks;
  const sortedTasks = useMemo(() => sortByOrder(rawTasks ?? []), [rawTasks]);

  const [tasks, setTasks] = useState([]);
  useEffect(() => {
    setTasks(sortedTasks);
  }, [sortedTasks]);

  const progress = useMemo(() => getProgress(tasks), [tasks]);

  const createTask = useCallback(
    (payload) => createTaskMutation.mutateAsync(payload),
    [createTaskMutation],
  );

  const toggleDone = useCallback(
    (taskId, done) =>
      updateTaskMutation.mutateAsync({ taskId, updates: { done: !done } }),
    [updateTaskMutation],
  );

  const cyclePriority = useCallback(
    (taskId, currentPriority) =>
      updateTaskMutation.mutateAsync({
        taskId,
        updates: { priority: nextPriority(currentPriority) },
      }),
    [updateTaskMutation],
  );

  const cycleRecurrence = useCallback(
    (taskId, currentRecurrence) =>
      updateTaskMutation.mutateAsync({
        taskId,
        updates: { recurrence: nextRecurrence(currentRecurrence) },
      }),
    [updateTaskMutation],
  );

  const updateTask = useCallback(
    (taskId, updates) => updateTaskMutation.mutateAsync({ taskId, updates }),
    [updateTaskMutation],
  );

  const deleteTask = useCallback(
    (taskId) => deleteTaskMutation.mutateAsync(taskId),
    [deleteTaskMutation],
  );

  const setTaskOrder = useCallback((reordered) => {
    setTasks(reordered);
  }, []);

  const persistReorder = useCallback(() => {
    reorderMutation.mutateAsync(tasks.map((t) => t.id));
  }, [tasks, reorderMutation]);

  const clearCompleted = useCallback(
    () => clearCompletedMutation.mutateAsync(),
    [clearCompletedMutation],
  );

  const createSubtask = useCallback(
    (taskId, text) =>
      createSubtaskMutation.mutateAsync({ taskId, subtask: { text } }),
    [createSubtaskMutation],
  );

  const toggleSubtaskDone = useCallback(
    (subtaskId, done) =>
      updateSubtaskMutation.mutateAsync({
        subtaskId,
        updates: { done: !done },
      }),
    [updateSubtaskMutation],
  );

  const deleteSubtask = useCallback(
    (subtaskId) => deleteSubtaskMutation.mutateAsync(subtaskId),
    [deleteSubtaskMutation],
  );

  return {
    tasks,
    progress,
    isLoading,
    createTask,
    toggleDone,
    cyclePriority,
    cycleRecurrence,
    updateTask,
    deleteTask,
    setTaskOrder,
    persistReorder,
    clearCompleted,
    createSubtask,
    toggleSubtaskDone,
    deleteSubtask,
  };
}

export { useTaskWidgetViewModel };
