import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createMediaItem,
  deleteMediaItem,
  fetchMediaItems,
  reorderMediaItems,
  updateMediaItem,
} from "./mediagrid.api";

function useMediaItems(widgetId) {
  return useQuery({
    queryKey: ["media", widgetId],
    queryFn: () => fetchMediaItems(widgetId),
    enabled: Boolean(widgetId),
  });
}

function useCreateMediaItem(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item) => createMediaItem(widgetId, item),
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: ["media", widgetId] });
      const previous = queryClient.getQueryData(["media", widgetId]);
      const optimisticItem = {
        id: `optimistic-media-${Date.now()}`,
        source: item.source ?? "",
        caption: item.caption ?? "",
        title: item.title ?? "",
        favorite: false,
        order: Array.isArray(previous?.mediaItems)
          ? previous.mediaItems.length
          : 0,
      };

      queryClient.setQueryData(["media", widgetId], (current) => {
        if (!current?.mediaItems) return { mediaItems: [optimisticItem] };
        return {
          ...current,
          mediaItems: [...current.mediaItems, optimisticItem],
        };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["media", widgetId], context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["media", widgetId] }),
  });
}

function useUpdateMediaItem(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ mediaItemId, updates }) =>
      updateMediaItem(mediaItemId, updates),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["media", widgetId] }),
  });
}

function useDeleteMediaItem(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteMediaItem,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["media", widgetId] }),
  });
}

function useReorderMediaItems(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mediaItemIds) => reorderMediaItems(widgetId, mediaItemIds),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["media", widgetId] }),
  });
}

export {
  useCreateMediaItem,
  useDeleteMediaItem,
  useMediaItems,
  useReorderMediaItems,
  useUpdateMediaItem,
};
