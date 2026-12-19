import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTiles, fetchTile, createTile, updateTile, deleteTile } from "./tile.api";

function useTiles() {
  return useQuery({ queryKey: ["tiles"], queryFn: fetchTiles });
}

function useTile(tileId) {
  return useQuery({
    queryKey: ["tile", tileId],
    queryFn: () => fetchTile(tileId),
    enabled: Boolean(tileId),
  });
}

function useCreateTile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createTile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tiles"] }),
  });
}

function useUpdateTile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tileId, updates }) => updateTile(tileId, updates),
    onSuccess: (_data, { tileId }) => {
      queryClient.invalidateQueries({ queryKey: ["tiles"] });
      queryClient.invalidateQueries({ queryKey: ["tile", tileId] });
    },
  });
}

function useDeleteTile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tiles"] }),
  });
}

export { useTiles, useTile, useCreateTile, useUpdateTile, useDeleteTile };
