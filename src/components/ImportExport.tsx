"use client";

import { Download, Upload } from "lucide-react";
import { exportState, importState } from "@/lib/store";
import type { AppState } from "@/types/tournament";

export function ImportExport({ state, setState }: { state: AppState; setState: (state: AppState) => void }) {
  return (
    <div className="io-row">
      <button
        type="button"
        className="secondary-button"
        onClick={() => {
          const blob = new Blob([exportState(state)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `world-cup-predictor-${new Date().toISOString().slice(0, 10)}.json`;
          link.click();
          URL.revokeObjectURL(url);
        }}
      >
        <Download size={16} />
        Export JSON
      </button>
      <label className="secondary-button file-button">
        <Upload size={16} />
        Import JSON
        <input
          type="file"
          accept="application/json"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const raw = await file.text();
            setState(importState(raw));
          }}
        />
      </label>
    </div>
  );
}
