import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchNote, upsertNote } from "./note.api";

function useNote(widgetId) {
  return useQuery({
    queryKey: ["note", widgetId],
    queryFn: () => fetchNote(widgetId),
    enabled: Boolean(widgetId),
  });
}

function useUpsertNote(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => upsertNote(widgetId, data),
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey: ["note", widgetId] });
      const previous = queryClient.getQueryData(["note", widgetId]);

      queryClient.setQueryData(["note", widgetId], (current) => {
        const currentNote = current?.note ?? {};
        return {
          ...current,
          note: {
            ...currentNote,
            ...updates,
            updatedAt: new Date().toISOString(),
          },
        };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["note", widgetId], context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["note", widgetId] }),
  });
}

export { useNote, useUpsertNote };
