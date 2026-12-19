import { useDragContext } from "@/contexts/DragContext";
import { normalizeUrl } from "@/features/widgets/resource/lib/normalizeUrl";
import { apiDelete, apiPost, apiPut } from "@/shared/lib/api.client";
import { useUiStore } from "@/stores/uiStore";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { buildSandboxMergePlan } from "../view/sandboxMerge";

function appendWidgetToTile(tile, createdWidget) {
  if (!tile || !createdWidget) return tile;
  const widgets = Array.isArray(tile.widgets) ? tile.widgets : [];
  if (widgets.some((widget) => widget.id === createdWidget.id)) {
    return tile;
  }

  return {
    ...tile,
    widgets: [...widgets, createdWidget],
  };
}

function appendWidgetToTilesCache(current, targetTileId, createdWidget) {
  if (!current) return current;

  if (Array.isArray(current)) {
    return current.map((tile) =>
      String(tile.id) === String(targetTileId)
        ? appendWidgetToTile(tile, createdWidget)
        : tile,
    );
  }

  const currentTiles = Array.isArray(current.tiles) ? current.tiles : null;
  if (!currentTiles) {
    return current;
  }

  return {
    ...current,
    tiles: currentTiles.map((tile) =>
      String(tile.id) === String(targetTileId)
        ? appendWidgetToTile(tile, createdWidget)
        : tile,
    ),
  };
}

function removeWidgetFromTilesCache(current, targetTileId, widgetId) {
  if (!current) return current;
  if (Array.isArray(current)) {
    return current.map((tile) =>
      String(tile.id) === String(targetTileId)
        ? {
            ...tile,
            widgets: (tile.widgets || []).filter(
              (w) => String(w.id) !== String(widgetId),
            ),
          }
        : tile,
    );
  }

  const currentTiles = Array.isArray(current.tiles) ? current.tiles : null;
  if (!currentTiles) return current;

  return {
    ...current,
    tiles: currentTiles.map((tile) =>
      String(tile.id) === String(targetTileId)
        ? {
            ...tile,
            widgets: (tile.widgets || []).filter(
              (w) => String(w.id) !== String(widgetId),
            ),
          }
        : tile,
    ),
  };
}

function appendWidgetToTileCache(current, targetTileId, createdWidget) {
  if (!current) return current;

  if (String(current.id) === String(targetTileId)) {
    return appendWidgetToTile(current, createdWidget);
  }

  if (String(current.tile?.id) === String(targetTileId)) {
    return {
      ...current,
      tile: appendWidgetToTile(current.tile, createdWidget),
    };
  }

  return current;
}

function removeWidgetFromTileCache(current, targetTileId, widgetId) {
  if (!current) return current;

  if (String(current.id) === String(targetTileId)) {
    return {
      ...current,
      widgets: (current.widgets || []).filter(
        (w) => String(w.id) !== String(widgetId),
      ),
    };
  }

  if (String(current.tile?.id) === String(targetTileId)) {
    return {
      ...current,
      tile: {
        ...current.tile,
        widgets: (current.tile.widgets || []).filter(
          (w) => String(w.id) !== String(widgetId),
        ),
      },
    };
  }

  return current;
}

function useSandboxDragDropViewModel({ tiles }) {
  const queryClient = useQueryClient();
  const setSandboxHighlightTileId = useUiStore(
    (s) => s.setSandboxHighlightTileId,
  );
  const { setHotTileId, endDrag } = useDragContext();

  const handleDragEnterTile = useCallback(
    (tileId) => {
      setSandboxHighlightTileId(tileId);
      setHotTileId(tileId);
    },
    [setHotTileId, setSandboxHighlightTileId],
  );

  const handleDragLeaveTile = useCallback(() => {
    setSandboxHighlightTileId(null);
    setHotTileId(null);
  }, [setHotTileId, setSandboxHighlightTileId]);

  const handleDropItem = useCallback(
    async (item, tileId, opts) => {
      const tile = tiles.find((entry) => entry.id === tileId);
      if (!tile) {
        setSandboxHighlightTileId(null);
        setHotTileId(null);
        endDrag();
        return;
      }
      const plan = buildSandboxMergePlan(item, tile.widgets ?? []);
      const preferredWidgetId = opts?.preferredWidgetId;
      // Do not allow preferred widget merges for notes — notes always create new widgets
      if (preferredWidgetId && plan.targetType !== "note") {
        const preferred = (tile.widgets ?? []).find(
          (w) => String(w.id) === String(preferredWidgetId),
        );
        if (preferred) {
          plan.widget = preferred;
        }
      }

      // Enforce that note drops never reuse existing widgets
      if (plan.targetType === "note") {
        plan.widget = null;
      }
      const targetTileId = tile.id;

      try {
        if (!plan.targetType) {
          return;
        }

        let createdWidget = null;
        let createdWidgetJustNow = false;

        // For resource drops, resolve a usable URL before creating any widget.
        if (plan.targetType === "resource") {
          const rawUrl = item.data?.url;
          let resolved = null;
          if (rawUrl) {
            const normalized = normalizeUrl(rawUrl);
            resolved = normalized ?? item.text ?? null;
          } else {
            resolved = item.text ?? null;
          }
          if (!resolved) {
            // No usable URL or text to use; abort creation.
            return;
          }
          // store resolved value for sending to endpoints
          item = {
            ...(item || {}),
            data: { ...(item?.data || {}), url: resolved },
          };
        }

        if (!plan.widget) {
          const widget = await apiPost(`/tiles/${targetTileId}/widgets`, {
            title: plan.title || item.type,
            type: plan.targetType,
          });
          const cw = widget?.widget;
          if (!cw) throw new Error("widget missing");
          createdWidget = cw;
          createdWidgetJustNow = true;

          queryClient.setQueryData(["tiles"], (current) =>
            appendWidgetToTilesCache(current, targetTileId, createdWidget),
          );
          queryClient.setQueryData(["tile", targetTileId], (current) =>
            appendWidgetToTileCache(current, targetTileId, createdWidget),
          );

          plan.widget = createdWidget;
        }

        if (plan.targetType === "task") {
          const taskText =
            item?.text || item?.data?.text || item?.data?.content;
          if (!taskText) {
            return;
          }
          const created = await apiPost(`/widgets/${plan.widget.id}/tasks`, {
            text: taskText,
            priority: item?.data?.priority ?? null,
            dueDate: item?.data?.dueDate ?? null,
            recurrence: item?.data?.recurrence ?? null,
            note: item?.data?.note ?? null,
          });

          const createdTask = created?.task;
          if (createdTask) {
            queryClient.setQueryData(["tasks", plan.widget.id], (current) => {
              const existingTasks = current?.tasks ?? [];
              if (existingTasks.some((task) => task.id === createdTask.id)) {
                return current;
              }

              const nextTasks = [...existingTasks, createdTask].sort(
                (a, b) => (a.order ?? 0) - (b.order ?? 0),
              );

              return {
                ...(current ?? {}),
                tasks: nextTasks,
              };
            });
          }
        } else if (plan.targetType === "resource") {
          try {
            const created = await apiPost(
              `/widgets/${plan.widget.id}/resources`,
              {
                url: item.data?.url || item.text,
                title: item.text,
              },
            );
            const createdResource = created?.resource;
            if (createdResource) {
              queryClient.setQueryData(
                ["resources", plan.widget.id],
                (current) => {
                  const existing = current?.resources ?? [];
                  if (existing.some((r) => r.id === createdResource.id))
                    return current;
                  return {
                    ...(current ?? {}),
                    resources: [...existing, createdResource],
                  };
                },
              );
            }
          } catch (err) {
            if (createdWidgetJustNow && createdWidget?.id) {
              await apiDelete(`/widgets/${createdWidget.id}`).catch(() => {});
              queryClient.setQueryData(["tiles"], (current) =>
                removeWidgetFromTilesCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
              queryClient.setQueryData(["tile", targetTileId], (current) =>
                removeWidgetFromTileCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
            }
            throw err;
          }
        } else if (plan.targetType === "note") {
          const noteContent = item?.data?.content || item?.text || null;
          await apiPut(`/widgets/${plan.widget.id}/note`, {
            title: item?.text || item?.data?.title || null,
            content: noteContent,
            color: item?.data?.color ?? null,
          });
        } else if (plan.targetType === "mediagrid") {
          try {
            const created = await apiPost(`/widgets/${plan.widget.id}/media`, {
              title: item.text,
              source: item.data?.source || item.text,
            });
            const mediaItem = created?.mediaItem || created?.media || created;
            if (mediaItem) {
              queryClient.setQueryData(["media", plan.widget.id], (current) => {
                const existing = current?.mediaItems ?? [];
                if (existing.some((m) => m.id === mediaItem.id)) return current;
                return {
                  ...(current ?? {}),
                  mediaItems: [...existing, mediaItem],
                };
              });
            }
          } catch (err) {
            if (createdWidgetJustNow && createdWidget?.id) {
              await apiDelete(`/widgets/${createdWidget.id}`).catch(() => {});
              queryClient.setQueryData(["tiles"], (current) =>
                removeWidgetFromTilesCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
              queryClient.setQueryData(["tile", targetTileId], (current) =>
                removeWidgetFromTileCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
            }
            throw err;
          }
        } else if (plan.targetType === "calendar") {
          const startAt = item?.data?.startAt || new Date().toISOString();
          const endAt =
            item?.data?.endAt ||
            new Date(Date.now() + 60 * 60 * 1000).toISOString();

          try {
            const created = await apiPost(`/widgets/${plan.widget.id}/events`, {
              title: item?.text || item?.data?.title || "Untitled Event",
              startAt,
              endAt,
              allDay: item?.data?.allDay ?? false,
              location: item?.data?.location,
              description: item?.data?.description,
              color: item?.data?.color,
              recurrence: item?.data?.recurrence ?? null,
            });
            const createdEvent = created?.event || created;
            if (createdEvent) {
              queryClient.setQueryData(
                ["events", plan.widget.id],
                (current) => {
                  const existing = current?.events ?? [];
                  if (existing.some((e) => e.id === createdEvent.id))
                    return current;
                  return {
                    ...(current ?? {}),
                    events: [...existing, createdEvent],
                  };
                },
              );
            }
          } catch (err) {
            if (createdWidgetJustNow && createdWidget?.id) {
              await apiDelete(`/widgets/${createdWidget.id}`).catch(() => {});
              queryClient.setQueryData(["tiles"], (current) =>
                removeWidgetFromTilesCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
              queryClient.setQueryData(["tile", targetTileId], (current) =>
                removeWidgetFromTileCache(
                  current,
                  targetTileId,
                  createdWidget.id,
                ),
              );
            }
            throw err;
          }
        }

        const sandboxItemId = item?.id;
        if (sandboxItemId) {
          await apiDelete(`/sandbox/${sandboxItemId}`);
        }

        queryClient.setQueryData(["sandbox"], (current) => {
          const draggedId = String(item?.id ?? "");
          return {
            ...(current ?? {}),
            sandboxItems: (current?.sandboxItems ?? []).filter(
              (entry) => String(entry.id) !== draggedId,
            ),
          };
        });

        await queryClient.invalidateQueries({ queryKey: ["sandbox"] });
        await queryClient.invalidateQueries({ queryKey: ["tiles"] });
        await queryClient.invalidateQueries({
          queryKey: ["tile", targetTileId],
        });
        if (plan.targetType === "task" && plan.widget?.id) {
          await queryClient.invalidateQueries({
            queryKey: ["tasks", plan.widget.id],
          });
        }
      } finally {
        setSandboxHighlightTileId(null);
        setHotTileId(null);
        endDrag();
      }
    },
    [endDrag, queryClient, setHotTileId, setSandboxHighlightTileId, tiles],
  );

  return {
    handleDropItem,
    handleDragEnterTile,
    handleDragLeaveTile,
  };
}

export { useSandboxDragDropViewModel };
