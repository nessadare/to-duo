import { useCallback } from "react";
import { useDeleteTile, useUpdateTile } from "../tiles/model/tile.queries";
import { sortWidgets } from "../tiles/model/tile.selectors";
import { useUpdateWidget } from "../widgets/model/widget.queries";

function useTileExpandedOverlayViewModel({ tile, onClose }) {
  const updateTileMutation = useUpdateTile();
  const deleteTileMutation = useDeleteTile();
  const updateWidgetMutation = useUpdateWidget();

  const handleTileUpdate = useCallback(
    (updates) => {
      if (!tile) return;
      updateTileMutation.mutate({ tileId: tile.id, updates });
    },
    [tile, updateTileMutation],
  );

  const handleDeleteTile = useCallback(async () => {
    if (!tile) return;
    await deleteTileMutation.mutateAsync(tile.id);
    onClose();
  }, [tile, deleteTileMutation, onClose]);

  const handleMoveWidget = useCallback(
    (widgetId, direction) => {
      if (!tile) return;

      const widgets = sortWidgets(tile.widgets);
      const index = widgets.findIndex((widget) => widget.id === widgetId);
      if (index === -1) return;

      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= widgets.length) return;

      const current = widgets[index];
      const target = widgets[targetIndex];

      updateWidgetMutation.mutate({
        widgetId: current.id,
        updates: { order: target.order },
      });
      updateWidgetMutation.mutate({
        widgetId: target.id,
        updates: { order: current.order },
      });
    },
    [tile, updateWidgetMutation],
  );

  const handleWidgetUpdate = useCallback(
    (widgetId, updates) =>
      updateWidgetMutation.mutateAsync({
        widgetId,
        updates,
      }),
    [updateWidgetMutation],
  );

  return {
    handleTileUpdate,
    handleDeleteTile,
    handleMoveWidget,
    handleWidgetUpdate,
  };
}

export { useTileExpandedOverlayViewModel };
