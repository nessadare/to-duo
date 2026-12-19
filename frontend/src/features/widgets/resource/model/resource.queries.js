import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createResource,
  deleteResource,
  fetchResources,
  reorderResources,
  updateResource,
} from "./resource.api";

function useResources(widgetId) {
  return useQuery({
    queryKey: ["resources", widgetId],
    queryFn: () => fetchResources(widgetId),
    enabled: Boolean(widgetId),
  });
}

function useCreateResource(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resource) => createResource(widgetId, resource),
    onMutate: async (resource) => {
      await queryClient.cancelQueries({ queryKey: ["resources", widgetId] });
      const previous = queryClient.getQueryData(["resources", widgetId]);
      const optimisticResource = {
        id: `optimistic-resource-${Date.now()}`,
        title: resource.title,
        url: resource.url,
        description: resource.description ?? "",
        tag: resource.tag ?? null,
        rating: resource.rating ?? 0,
        notes: resource.notes ?? "",
        order: Array.isArray(previous?.resources)
          ? previous.resources.length
          : 0,
      };

      queryClient.setQueryData(["resources", widgetId], (current) => {
        if (!current?.resources) return { resources: [optimisticResource] };
        return {
          ...current,
          resources: [...current.resources, optimisticResource],
        };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["resources", widgetId], context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["resources", widgetId] }),
  });
}

function useUpdateResource(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ resourceId, updates }) =>
      updateResource(resourceId, updates),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["resources", widgetId] }),
  });
}

function useDeleteResource(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteResource,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["resources", widgetId] }),
  });
}

function useReorderResources(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resourceItemIds) =>
      reorderResources(widgetId, resourceItemIds),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["resources", widgetId] }),
  });
}

export {
  useCreateResource,
  useDeleteResource,
  useReorderResources,
  useResources,
  useUpdateResource,
};
