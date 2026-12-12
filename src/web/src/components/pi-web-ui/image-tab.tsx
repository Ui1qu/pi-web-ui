import { DownloadIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { workspaceFileUrl } from "../../core/file-url";
import { formatBytes } from "../../core/format";
import { useStrings } from "../../core/i18n";
import type { ImagePanelTab } from "../../core/types";

/** Image preview for a workspace file. The file streams from the Pi extension. */
export default function ImageTab({ tab }: { tab: ImagePanelTab }) {
  const t = useStrings();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  return (
    <section aria-label={tab.title} className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-mono text-muted-foreground text-xs" title={tab.path}>
            {tab.path}
          </div>
          {tab.size != null && <div className="text-muted-foreground text-xs">{formatBytes(tab.size)}</div>}
        </div>
        <Button asChild size="sm" variant="ghost">
          <a
            aria-label={t.image.download(tab.title)}
            download={tab.title}
            href={workspaceFileUrl(tab.path, { download: true })}
            title={t.common.download}
          >
            <DownloadIcon className="size-4" />
            <span className="hidden sm:inline">{t.common.download}</span>
          </a>
        </Button>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center overflow-auto bg-muted/30 p-3">
        {status === "error" ? (
          <p className="text-destructive text-sm" role="status">
            {t.image.cannotDisplay}
          </p>
        ) : (
          <>
            {status === "loading" && (
              <div className="col-start-1 row-start-1 flex items-center gap-2 text-muted-foreground text-sm">
                <LoaderCircleIcon aria-hidden="true" className="size-4 animate-spin" />
                {t.image.loading}
              </div>
            )}
            <img
              alt={tab.title}
              className="col-start-1 row-start-1 max-h-full max-w-full object-contain"
              onError={() => setStatus("error")}
              onLoad={() => setStatus("ready")}
              src={workspaceFileUrl(tab.path, { version: tab.version })}
            />
          </>
        )}
      </div>
    </section>
  );
}
