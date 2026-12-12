import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { classifyDataTransfer, type DropResult } from './classifyDrop';

/** Whether files are currently being dragged over the window. */
const useFileDragStore = create<{ isDragging: boolean }>(() => ({ isDragging: false }));

export function useIsDraggingFiles(): boolean {
  return useFileDragStore((state) => state.isDragging);
}

function setDragging(isDragging: boolean) {
  useFileDragStore.setState({ isDragging });
}

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

/**
 * Lets the user drop files anywhere in the window. Also stops the browser's
 * default behaviour of opening a dropped file in place of the app.
 */
export function useWindowDrop(onDrop: (result: DropResult) => void) {
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  useEffect(() => {
    // dragenter/dragleave fire for every child element, so count them to know
    // when the drag has really left the window.
    let depth = 0;

    const handleDragEnter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth += 1;
      setDragging(true);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault(); // Required, or the browser refuses the drop.
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };

    const handleDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      if (event.dataTransfer) onDropRef.current(classifyDataTransfer(event.dataTransfer));
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
      setDragging(false);
    };
  }, []);
}
