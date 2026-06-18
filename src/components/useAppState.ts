"use client";

import { useEffect, useState } from "react";
import { createInitialState, loadState, saveState } from "@/lib/store";
import type { AppState } from "@/types/tournament";

export function useAppState() {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(loadState());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) saveState(state);
  }, [ready, state]);

  return { state, setState, ready };
}
