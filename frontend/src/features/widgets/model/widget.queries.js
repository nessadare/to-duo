import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createWidget, updateWidget } from "./widget.api";

function useCreateWidget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tileId, widget }) => createWidget(tileId, widget),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tiles"] });
      if (variables?.tileId) {
        queryClient.invalidateQueries({ queryKey: ["tile", variables.tileId] });
      }
    },
  });
}

function useUpdateWidget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ widgetId, updates }) => updateWidget(widgetId, updates),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tiles"] }),
  });
}

export { useCreateWidget, useUpdateWidget };
