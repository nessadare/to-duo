import { useCallback } from "react";
import { useNote, useUpsertNote } from "../model/note.queries";

function useNoteWidgetViewModel(widgetId) {
  const { data, isLoading } = useNote(widgetId);
  const upsertMutation = useUpsertNote(widgetId);

  const note = data?.note ?? null;

  const saveNote = useCallback(
    (updates) => upsertMutation.mutateAsync(updates),
    [upsertMutation],
  );

  return {
    note,
    isLoading,
    isSaving: upsertMutation.isPending,
    saveNote,
  };
}

export { useNoteWidgetViewModel };
