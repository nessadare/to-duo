import { create } from "zustand";

const useUiStore = create((set) => ({
  activeLens: [],
  isCommandPaletteOpen: false,
  expandedTileId: null,
  isSandboxOpen: false,
  sandboxHighlightTileId: null,

  setActiveLens: (lens) => set({ activeLens: lens }),
  toggleLens: (tag) =>
    set((state) => ({
      activeLens: state.activeLens.includes(tag)
        ? state.activeLens.filter((t) => t !== tag)
        : [...state.activeLens, tag],
    })),
  setCommandPaletteOpen: (isOpen) => set({ isCommandPaletteOpen: isOpen }),
  setExpandedTileId: (id) => set({ expandedTileId: id }),
  setIsSandboxOpen: (isOpen) => set({ isSandboxOpen: isOpen }),
  setSandboxHighlightTileId: (id) => set({ sandboxHighlightTileId: id }),
}));

export { useUiStore };
