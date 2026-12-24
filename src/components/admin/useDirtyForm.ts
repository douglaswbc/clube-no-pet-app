"use client";

import { useCallback, useState } from "react";

/** Snapshot do formulário para detectar alterações não salvas. */
export function useDirtyForm<T>(initial: T) {
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(initial));
  const markSaved = useCallback((value: T) => setSnapshot(JSON.stringify(value)), []);
  const isDirty = useCallback((value: T) => JSON.stringify(value) !== snapshot, [snapshot]);
  return { markSaved, isDirty };
}
