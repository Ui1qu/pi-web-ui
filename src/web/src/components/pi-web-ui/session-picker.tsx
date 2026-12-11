import { Button } from "@/components/ui/button";

import { useStrings } from "../../core/i18n";
import type { SessionSummary } from "../../core/types";
import { Modal } from "./modal";

const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1).replace(/\.jsonl$/, "");

const formatTime = (timestamp?: number) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function SessionPicker({
  onClose,
  onSelect,
  sessions,
}: {
  onClose: () => void;
  onSelect: (session: SessionSummary) => void;
  sessions: SessionSummary[];
}) {
  const t = useStrings();
  return (
    <Modal onClose={onClose} title={t.sessionPicker.title}>
      <div className="max-h-96 overflow-y-auto">
        {sessions.map((session) => (
          <button
            className="flex w-full flex-col gap-0.5 rounded-md px-3 py-2 text-left hover:bg-muted"
            key={session.path}
            onClick={() => onSelect(session)}
            type="button"
          >
            <div className="flex w-full items-center gap-2">
              <span className="min-w-0 truncate text-sm">
                {session.name || session.preview || basename(session.path)}
              </span>
              {session.current && (
                <span className="shrink-0 rounded border px-1 text-[10px] text-muted-foreground uppercase">
                  {t.sessionPicker.current}
                </span>
              )}
              <span className="ml-auto shrink-0 text-muted-foreground text-xs">{formatTime(session.updatedAt)}</span>
            </div>
            {session.preview && session.preview !== session.name && (
              <div className="w-full truncate text-muted-foreground text-xs">{session.preview}</div>
            )}
            <div className="w-full truncate font-mono text-[11px] text-muted-foreground">{session.path}</div>
          </button>
        ))}
        {sessions.length === 0 && (
          <div className="px-3 py-8 text-center text-muted-foreground text-sm">{t.sessionPicker.empty}</div>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose} type="button" variant="outline">
          {t.common.close}
        </Button>
      </div>
    </Modal>
  );
}
