import { createContext, useContext, useMemo, useState } from "react";

const DragContext = createContext({
  isDragging: false,
  dragType: null,
  dragData: null,
  hotTileId: null,
  startDrag: () => {},
  endDrag: () => {},
  setHotTileId: () => {},
});

function DragProvider({ children }) {
  const [dragState, setDragState] = useState({
    isDragging: false,
    dragType: null,
    dragData: null,
  });
  const [hotTileId, setHotTileId] = useState(null);

  const value = useMemo(
    () => ({
      isDragging: dragState.isDragging,
      dragType: dragState.dragType,
      dragData: dragState.dragData,
      hotTileId,
      startDrag: (type, data) => {
        setDragState({
          isDragging: true,
          dragType: type,
          dragData: data ?? null,
        });
      },
      endDrag: () => {
        setDragState({ isDragging: false, dragType: null, dragData: null });
        setHotTileId(null);
      },
      setHotTileId,
    }),
    [dragState, hotTileId],
  );

  return <DragContext.Provider value={value}>{children}</DragContext.Provider>;
}

function useDragContext() {
  return useContext(DragContext);
}

export { DragContext, DragProvider, useDragContext };
