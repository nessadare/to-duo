import { useCallback, useMemo } from "react";
import {
  useCreateMediaItem,
  useDeleteMediaItem,
  useMediaItems,
  useUpdateMediaItem,
} from "../model/mediagrid.queries";

function sortByOrder(items) {
  return [...(items ?? [])].sort((a, b) => a.order - b.order);
}

function isHttpUrl(value) {
  if (!value || typeof value !== "string") return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function deriveDisplayedMediaItems(mediaItems, { searchQuery = "" } = {}) {
  const query = searchQuery.trim().toLowerCase();

  const shaped = mediaItems.map((item) => {
    const imageUrl = isHttpUrl(item.source) ? item.source : "";
    const quote =
      (typeof item.quote === "string" && item.quote.trim()) ||
      (!imageUrl ? item.caption?.trim() : "") ||
      "";
    const sourceAttribution =
      item.sourceAttribution?.trim() ||
      (!imageUrl ? item.title?.trim() : item.title?.trim()) ||
      "";

    const searchBlob = [
      item.quote,
      item.caption,
      item.title,
      item.source,
      item.sourceAttribution,
      quote,
      sourceAttribution,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return {
      ...item,
      imageUrl,
      quote,
      sourceAttribution,
      isQuote: Boolean(quote),
      searchBlob,
    };
  });

  if (!query) return shaped;
  return shaped.filter((item) => item.searchBlob.includes(query));
}

function useMediaGridWidgetViewModel(widgetId, viewState = {}) {
  const { searchQuery = "" } = viewState;
  const { data, isLoading } = useMediaItems(widgetId);
  const createMutation = useCreateMediaItem(widgetId);
  const updateMutation = useUpdateMediaItem(widgetId);
  const deleteMutation = useDeleteMediaItem(widgetId);

  const mediaItems = useMemo(() => sortByOrder(data?.mediaItems), [data]);
  const displayedMediaItems = useMemo(
    () => deriveDisplayedMediaItems(mediaItems, { searchQuery }),
    [mediaItems, searchQuery],
  );

  const createMediaItem = useCallback(
    (item) => createMutation.mutateAsync(item),
    [createMutation],
  );

  const toggleFavorite = useCallback(
    (mediaItemId, favorite) =>
      updateMutation.mutateAsync({
        mediaItemId,
        updates: { favorite: !favorite },
      }),
    [updateMutation],
  );

  const updateMediaItem = useCallback(
    (mediaItemId, updates) =>
      updateMutation.mutateAsync({ mediaItemId, updates }),
    [updateMutation],
  );

  const deleteMediaItem = useCallback(
    (mediaItemId) => deleteMutation.mutateAsync(mediaItemId),
    [deleteMutation],
  );

  return {
    mediaItems,
    displayedMediaItems,
    isLoading,
    createMediaItem,
    toggleFavorite,
    updateMediaItem,
    deleteMediaItem,
  };
}

export { useMediaGridWidgetViewModel };
