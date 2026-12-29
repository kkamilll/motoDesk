import { useEffect, useRef } from 'react';

const openLayers: symbol[] = [];

/** Zamyka okno klawiszem Escape. Przy kilku otwartych warstwach reaguje tylko najwyższa. */
export function useEscapeKey(onClose: () => void, active = true): void {
  const callback = useRef(onClose);
  callback.current = onClose;

  useEffect(() => {
    if (!active) return;
    const layer = Symbol('layer');
    openLayers.push(layer);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && openLayers[openLayers.length - 1] === layer) {
        e.preventDefault();
        callback.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      openLayers.splice(openLayers.indexOf(layer), 1);
    };
  }, [active]);
}
