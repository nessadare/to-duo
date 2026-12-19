import { useCallback, useMemo } from "react";
import {
  useCreateSandboxItem,
  useDeleteSandboxItem,
  useSandboxItems,
} from "../model/sandbox.queries";

function useSandboxViewModel() {
  const { data, isLoading } = useSandboxItems();
  const createMutation = useCreateSandboxItem();
  const deleteMutation = useDeleteSandboxItem();

  const items = useMemo(() => data?.sandboxItems ?? [], [data]);

  const addItem = useCallback(
    (payload) => createMutation.mutateAsync(payload),
    [createMutation],
  );

  const removeItem = useCallback(
    (itemId) => deleteMutation.mutateAsync(itemId),
    [deleteMutation],
  );

  return {
    items,
    isLoading,
    isAdding: createMutation.isPending,
    addItem,
    removeItem,
  };
}

export { useSandboxViewModel };
