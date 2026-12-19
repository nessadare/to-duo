import { computeBentoLayout } from "@/shared/lib/layoutEngine";
import { useUiStore } from "@/stores/uiStore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useCreateWidget,
  useUpdateWidget,
} from "../../widgets/model/widget.queries";
import { useAttentionSummary } from "../../attention/useAttentionSummary";
import {
  useCreateTile,
  useDeleteTile,
  useTiles,
  useUpdateTile,
} from "../model/tile.queries";

function useTilesViewModel() {
  const { data, isLoading, error } = useTiles();
  const createTileMutation = useCreateTile();
  const updateTileMutation = useUpdateTile();
  const deleteTileMutation = useDeleteTile();
  const createWidgetMutation = useCreateWidget();
  const updateWidgetMutation = useUpdateWidget();

  const activeLens = useUiStore((s) => s.activeLens);
  const expandedTileId = useUiStore((s) => s.expandedTileId);
  const setExpandedTileId = useUiStore((s) => s.setExpandedTileId);

  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setContainerWidth(entry.contentRect.width);
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const tiles = data?.tiles ?? [];
  const { tileMatches } = useAttentionSummary({ tiles });

  const tilesWithTodayMatch = useMemo(
    () =>
      tiles.map((tile) => ({
        ...tile,
        __todayMatch: tileMatches.has(tile.id),
      })),
    [tileMatches, tiles],
  );

  const layout = useMemo(() => {
    if (!containerWidth) return new Map();
    return computeBentoLayout(tilesWithTodayMatch, activeLens, containerWidth);
  }, [tilesWithTodayMatch, activeLens, containerWidth]);

  const createTile = useCallback(
    async (tile) => {
      const { initialWidgetType, initialWidgetTitle, ...tilePayload } =
        tile ?? {};
      const response = await createTileMutation.mutateAsync(tilePayload);

      const tileId = response?.tile?.id;
      if (tileId && initialWidgetType) {
        await createWidgetMutation.mutateAsync({
          tileId,
          widget: {
            type: initialWidgetType,
            title: initialWidgetTitle,
          },
        });
      }

      return response;
    },
    [createTileMutation, createWidgetMutation],
  );

  const updateTile = useCallback(
    (tileId, updates) => updateTileMutation.mutateAsync({ tileId, updates }),
    [updateTileMutation],
  );

  const deleteTile = useCallback(
    (tileId) => deleteTileMutation.mutateAsync(tileId),
    [deleteTileMutation],
  );

  const updateWidget = useCallback(
    (widgetId, updates) =>
      updateWidgetMutation.mutateAsync({
        widgetId,
        updates,
      }),
    [updateWidgetMutation],
  );

  return {
    tiles,
    layout,
    isLoading,
    error,
    containerRef,
    activeLens,
    expandedTileId,
    setExpandedTileId,
    createTile,
    updateTile,
    updateWidget,
    deleteTile,
  };
}

export { useTilesViewModel };
