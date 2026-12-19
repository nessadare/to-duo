import { useCallback, useMemo } from "react";
import {
  useCreateResource,
  useDeleteResource,
  useResources,
  useUpdateResource,
} from "../model/resource.queries";

function sortByOrder(items) {
  return [...(items ?? [])].sort((a, b) => a.order - b.order);
}

function deriveDisplayedResources(
  resources,
  { sortMode, searchQuery = "", activeTag = null },
) {
  const query = searchQuery.trim().toLowerCase();

  const filtered = resources.filter((resource) => {
    if (activeTag && (resource.tag || "") !== activeTag) return false;
    if (!query) return true;

    const title = (resource.title || "").toLowerCase();
    const tag = (resource.tag || "").toLowerCase();
    return title.includes(query) || tag.includes(query);
  });

  if (sortMode === "rating") {
    return [...filtered].sort((a, b) => {
      const ratingDelta = (b.rating ?? 0) - (a.rating ?? 0);
      if (ratingDelta !== 0) return ratingDelta;
      return a.order - b.order;
    });
  }

  if (sortMode === "alpha") {
    return [...filtered].sort((a, b) => {
      const labelA = (a.title || a.url || "").toLowerCase();
      const labelB = (b.title || b.url || "").toLowerCase();
      return labelA.localeCompare(labelB);
    });
  }

  return filtered;
}

function useResourceWidgetViewModel(widgetId, viewState = {}) {
  const { sortMode = "added", searchQuery = "", activeTag = null } = viewState;
  const { data, isLoading } = useResources(widgetId);
  const createMutation = useCreateResource(widgetId);
  const updateMutation = useUpdateResource(widgetId);
  const deleteMutation = useDeleteResource(widgetId);

  const resources = useMemo(() => sortByOrder(data?.resources), [data]);
  const tags = useMemo(
    () => [
      ...new Set(resources.map((resource) => resource.tag).filter(Boolean)),
    ],
    [resources],
  );
  const displayedResources = useMemo(
    () =>
      deriveDisplayedResources(resources, {
        sortMode,
        searchQuery,
        activeTag,
      }),
    [resources, sortMode, searchQuery, activeTag],
  );

  const createResource = useCallback(
    (resource) => createMutation.mutateAsync(resource),
    [createMutation],
  );

  const toggleRead = useCallback(
    (resourceId, read) =>
      updateMutation.mutateAsync({ resourceId, updates: { read: !read } }),
    [updateMutation],
  );

  const toggleFavorite = useCallback(
    (resourceId, favorite) =>
      updateMutation.mutateAsync({
        resourceId,
        updates: { favorite: !favorite },
      }),
    [updateMutation],
  );

  const setRating = useCallback(
    (resourceId, rating) =>
      updateMutation.mutateAsync({ resourceId, updates: { rating } }),
    [updateMutation],
  );

  const updateResource = useCallback(
    (resourceId, updates) =>
      updateMutation.mutateAsync({ resourceId, updates }),
    [updateMutation],
  );

  const deleteResource = useCallback(
    (resourceId) => deleteMutation.mutateAsync(resourceId),
    [deleteMutation],
  );

  return {
    resources,
    tags,
    displayedResources,
    isLoading,
    createResource,
    toggleRead,
    toggleFavorite,
    setRating,
    updateResource,
    deleteResource,
  };
}

export { useResourceWidgetViewModel };
