import { ArrowDown, ArrowUp } from "lucide-react";

export function MoveControls({ onUp, onDown, disabledUp, disabledDown }: { onUp: () => void; onDown: () => void; disabledUp?: boolean; disabledDown?: boolean }) {
  return (
    <span className="move-controls">
      <button type="button" className="icon-button" onClick={onUp} disabled={disabledUp} aria-label="Move up" title="Move up">
        <ArrowUp size={16} />
      </button>
      <button type="button" className="icon-button" onClick={onDown} disabled={disabledDown} aria-label="Move down" title="Move down">
        <ArrowDown size={16} />
      </button>
    </span>
  );
}
