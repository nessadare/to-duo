import { apiGet, apiPost, apiPut, apiDelete } from "../../../../shared/lib/api.client";

async function fetchTasks(widgetId) {
  return apiGet(`/widgets/${widgetId}/tasks`);
}

async function createTask(widgetId, task) {
  return apiPost(`/widgets/${widgetId}/tasks`, task);
}

async function updateTask(taskId, updates) {
  return apiPut(`/tasks/${taskId}`, updates);
}

async function deleteTask(taskId) {
  return apiDelete(`/tasks/${taskId}`);
}

async function reorderTasks(widgetId, taskIds) {
  return apiPost(`/widgets/${widgetId}/tasks/reorder`, { taskIds });
}

async function clearCompletedTasks(widgetId) {
  return apiPost(`/widgets/${widgetId}/tasks/clear-completed`);
}

async function createSubtask(taskId, subtask) {
  return apiPost(`/tasks/${taskId}/subtasks`, subtask);
}

async function updateSubtask(subtaskId, updates) {
  return apiPut(`/subtasks/${subtaskId}`, updates);
}

async function deleteSubtask(subtaskId) {
  return apiDelete(`/subtasks/${subtaskId}`);
}

export {
  fetchTasks,
  createTask,
  updateTask,
  deleteTask,
  reorderTasks,
  clearCompletedTasks,
  createSubtask,
  updateSubtask,
  deleteSubtask,
};
