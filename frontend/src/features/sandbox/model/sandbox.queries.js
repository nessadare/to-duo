import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createSandboxItem,
  deleteSandboxItem,
  fetchSandboxItems,
} from "./sandbox.api";

function useSandboxItems() {
  return useQuery({
    queryKey: ["sandbox"],
    queryFn: fetchSandboxItems,
  });
}

function useCreateSandboxItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createSandboxItem,
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["sandbox"] });
      const previous = queryClient.getQueryData(["sandbox"]);
      const optimisticItem = {
        id: `optimistic-${Date.now()}`,
        type: payload.type,
        text: payload.text,
        data: payload.data ?? null,
        tags: payload.tags ?? [],
      };

      queryClient.setQueryData(["sandbox"], (current) => ({
        ...(current ?? {}),
        sandboxItems: [optimisticItem, ...(current?.sandboxItems ?? [])],
      }));

      return { previous, optimisticId: optimisticItem.id };
    },
    onError: (_error, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["sandbox"], context.previous);
      }
    },
    onSuccess: (data, _payload, context) => {
      const createdItem = data?.sandboxItem;
      if (!createdItem) {
        return;
      }

      queryClient.setQueryData(["sandbox"], (current) => {
        const currentItems = current?.sandboxItems ?? [];
        const withoutOptimistic = currentItems.filter(
          (item) => item.id !== context?.optimisticId,
        );

        return {
          ...(current ?? {}),
          sandboxItems: [createdItem, ...withoutOptimistic],
        };
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["sandbox"] });
    },
  });
}

function useDeleteSandboxItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSandboxItem,
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: ["sandbox"] });
      const previous = queryClient.getQueryData(["sandbox"]);

      queryClient.setQueryData(["sandbox"], (current) => ({
        ...(current ?? {}),
        sandboxItems: (current?.sandboxItems ?? []).filter(
          (item) => String(item.id) !== String(itemId),
        ),
      }));

      return { previous };
    },
    onError: (_error, _itemId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["sandbox"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["sandbox"] });
    },
  });
}

export { useCreateSandboxItem, useDeleteSandboxItem, useSandboxItems };
