import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearCompletedTasks,
  createSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  fetchTasks,
  reorderTasks,
  updateSubtask,
  updateTask,
} from "./task.api";

function useTasks(widgetId) {
  return useQuery({
    queryKey: ["tasks", widgetId],
    queryFn: () => fetchTasks(widgetId),
    enabled: Boolean(widgetId),
  });
}

function useCreateTask(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (task) => createTask(widgetId, task),
    onMutate: async (task) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", widgetId] });
      const previous = queryClient.getQueryData(["tasks", widgetId]);
      const optimisticTask = {
        id: `optimistic-task-${Date.now()}`,
        text: task.text,
        done: false,
        today: Boolean(task.today),
        dueDate: task.dueDate ?? null,
        priority: null,
        recurrence: null,
        subtasks: [],
        order: Array.isArray(previous?.tasks) ? previous.tasks.length : 0,
      };

      queryClient.setQueryData(["tasks", widgetId], (current) => {
        if (!current?.tasks) return { tasks: [optimisticTask] };
        return { ...current, tasks: [...current.tasks, optimisticTask] };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["tasks", widgetId], context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useUpdateTask(widgetId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, updates }) => updateTask(taskId, updates),
    onMutate: async ({ taskId, updates }) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", widgetId] });
      const previous = queryClient.getQueryData(["tasks", widgetId]);

      queryClient.setQueryData(["tasks", widgetId], (current) => {
        if (!current?.tasks) return current;

        const tasks = current.tasks.map((task) =>
          task.id === taskId ? { ...task, ...updates } : task,
        );

        if (updates?.done !== true) return { ...current, tasks };

        const recurringTask = tasks.find(
          (task) =>
            task.id === taskId &&
            task.recurrence &&
            ["daily", "weekly"].includes(task.recurrence),
        );

        if (!recurringTask) return { ...current, tasks };

        const baseDate = recurringTask.dueDate
          ? new Date(recurringTask.dueDate)
          : new Date();
        const nextDueDate = new Date(baseDate);
        nextDueDate.setUTCDate(
          nextDueDate.getUTCDate() +
            (recurringTask.recurrence === "daily" ? 1 : 7),
        );

        const maxOrder = tasks.reduce(
          (highest, task) => Math.max(highest, Number(task.order ?? 0)),
          -1,
        );

        return {
          ...current,
          tasks: [
            ...tasks,
            {
              id: `optimistic-recurring-${taskId}-${Date.now()}`,
              text: recurringTask.text,
              done: false,
              today: recurringTask.today ?? true,
              priority: recurringTask.priority ?? null,
              dueDate: nextDueDate.toISOString(),
              recurrence: recurringTask.recurrence,
              note: recurringTask.note ?? null,
              subtasks: [],
              order: maxOrder + 1,
            },
          ],
        };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["tasks", widgetId], context.previous);
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useDeleteTask(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTask,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useReorderTasks(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskIds) => reorderTasks(widgetId, taskIds),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useClearCompletedTasks(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => clearCompletedTasks(widgetId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useCreateSubtask(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, subtask }) => createSubtask(taskId, subtask),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useUpdateSubtask(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ subtaskId, updates }) => updateSubtask(subtaskId, updates),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

function useDeleteSubtask(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSubtask,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tasks", widgetId] }),
  });
}

export {
  useClearCompletedTasks,
  useCreateSubtask,
  useCreateTask,
  useDeleteSubtask,
  useDeleteTask,
  useReorderTasks,
  useTasks,
  useUpdateSubtask,
  useUpdateTask,
};
