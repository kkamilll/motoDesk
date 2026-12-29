import React, { useEffect, useRef, useState } from 'react';

const SAVE_DELAY_MS = 800;

/**
 * Wersja robocza pola zapisywanego automatycznie: wpisywany tekst żyje lokalnie, a na serwer trafia
 * po chwili bezczynności, po wyjściu z pola albo przy zamknięciu okna. Po błędzie zapisu tekst zostaje.
 */
function useAutoSave(value: string, onSave: (value: string) => Promise<unknown>) {
  const [draft, setDraft] = useState(value);
  const state = useRef({ latest: value, dirty: false, timer: 0 });
  const save = useRef(onSave);
  save.current = onSave;

  useEffect(() => {
    const s = state.current;
    // Serwer obcina spacje na końcach — nie zabieramy ich komuś, kto właśnie pisze dalej
    if (s.dirty || s.latest.trim() === value.trim()) return;
    s.latest = value;
    setDraft(value);
  }, [value]);

  const flush = useRef(() => {
    const s = state.current;
    window.clearTimeout(s.timer);
    if (!s.dirty) return;
    s.dirty = false;
    save.current(s.latest).catch(() => {
      s.dirty = true;
    });
  }).current;

  useEffect(() => () => flush(), [flush]);

  const change = (next: string) => {
    const s = state.current;
    s.latest = next;
    s.dirty = true;
    setDraft(next);
    window.clearTimeout(s.timer);
    s.timer = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  return { draft, change, flush };
}

interface AutoSaveProps {
  value: string;
  onSave: (value: string) => Promise<unknown>;
}

export const AutoSaveTextarea: React.FC<
  AutoSaveProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'onBlur'>
> = ({ value, onSave, ...props }) => {
  const { draft, change, flush } = useAutoSave(value, onSave);
  return <textarea {...props} value={draft} onChange={e => change(e.target.value)} onBlur={flush} />;
};

export const AutoSaveInput: React.FC<
  AutoSaveProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur'>
> = ({ value, onSave, ...props }) => {
  const { draft, change, flush } = useAutoSave(value, onSave);
  return <input {...props} value={draft} onChange={e => change(e.target.value)} onBlur={flush} />;
};
