import { CheckIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { PromptInputButton, PromptInputHeader, usePromptInputAttachments } from "@/components/ai-elements/prompt-input";
import { isImagePath } from "../../core/file-url";
import { formatBytes } from "../../core/format";
import { useStrings } from "../../core/i18n";
import {
  forgetWorkspaceUpload,
  pruneWorkspaceUploads,
  startWorkspaceUpload,
  useWorkspaceUpload,
  useWorkspaceUploadVersion,
  workspaceUpload,
} from "../../core/workspace-upload";
import { ImageLightbox, type ViewerImage } from "./image-lightbox";

export function PromptAttachmentButton({ disabled = false }: { disabled?: boolean }) {
  const attachments = usePromptInputAttachments();
  const t = useStrings();

  return (
    <PromptInputButton
      disabled={disabled}
      onClick={attachments.openFileDialog}
      tooltip={t.composer.attachFiles}
      type="button"
    >
      <PaperclipIcon className="size-4" />
    </PromptInputButton>
  );
}

/**
 * AttachmentChip is one file in the composer. The upload runs as soon as the file
 * is attached, so the chip is the progress display: percent while sending, a
 * check when the workspace copy exists, and the server's message on failure.
 */
function AttachmentChip({
  file,
  onView,
  onRemove,
}: {
  file: { id: string; filename?: string; mediaType?: string; url?: string };
  onView: () => void;
  onRemove: () => void;
}) {
  const t = useStrings();
  const upload = useWorkspaceUpload(file.id);
  const label = file.filename || "file";
  const state = upload?.status ?? "uploading";
  const isImage = Boolean(file.mediaType?.startsWith("image/")) || isImagePath(upload?.file?.path ?? "");
  // Non-pictures carry their name and size: the chip is also the only place a
  // member can confirm what exactly reached the workspace.
  const tooltip =
    upload?.error ?? (upload?.file ? t.composer.attachedSize(formatBytes(upload.file.size)) : undefined) ?? label;
  // The blob URL previews the picture immediately; the workspace copy is only a
  // fallback for files that arrived without one.
  const source =
    file.url ?? (upload?.file ? `/api/file?${new URLSearchParams({ path: upload.file.path })}` : undefined);

  return (
    <div className="relative size-16 overflow-hidden rounded-md border bg-background" title={tooltip}>
      {isImage && source ? (
        <button
          aria-label={`${t.image.viewer}: ${label}`}
          className="size-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={onView}
          type="button"
        >
          <img alt={label} className="size-full object-cover" src={source} />
        </button>
      ) : (
        <div className="flex size-full items-center justify-center px-1 text-center text-muted-foreground text-[10px] break-all">
          {label}
        </div>
      )}
      {state === "uploading" && (
        <div className="absolute inset-0 grid place-items-center bg-background/75">
          <span className="font-medium text-[11px] tabular-nums" title={t.composer.uploading(upload?.progress ?? 0)}>
            {upload?.progress ?? 0}%
          </span>
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-muted">
            <div className="h-full bg-primary transition-[width]" style={{ width: `${upload?.progress ?? 0}%` }} />
          </div>
        </div>
      )}
      {state === "error" && (
        <div className="absolute inset-0 grid place-items-center bg-destructive/15 p-1 text-center text-destructive text-[10px] leading-tight">
          {t.composer.uploadFailed}
        </div>
      )}
      {state === "done" && (
        <span
          className="absolute bottom-0.5 left-0.5 rounded-full bg-background/85 p-0.5 text-emerald-600"
          title={t.composer.uploaded}
        >
          <CheckIcon aria-hidden="true" className="size-3" />
        </span>
      )}
      <button
        aria-label={`${t.composer.removeAttachment}: ${label}`}
        className="absolute right-0.5 top-0.5 rounded bg-background/85 p-0.5 shadow-sm"
        onClick={onRemove}
        type="button"
      >
        <XIcon className="size-3" />
      </button>
    </div>
  );
}

export function PromptAttachmentPreview() {
  const attachments = usePromptInputAttachments();
  const t = useStrings();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  // A refused upload (size or type) has to say why next to the chip; a 64px
  // square only has room for a red mark.
  useWorkspaceUploadVersion();
  const failure = attachments.files
    .map((file) => workspaceUpload(file.id))
    .find((upload) => upload?.status === "error")?.error;

  // Anything attached starts uploading right away; the send only waits for the
  // paths, so a slow file never blocks typing.
  useEffect(() => {
    for (const file of attachments.files) startWorkspaceUpload(file.id, file);
    // Sending clears the list; finished uploads must not pile up in memory.
    pruneWorkspaceUploads(attachments.files.map((file) => file.id));
  }, [attachments.files]);

  if (!attachments.files.length) return null;

  const pictures: ViewerImage[] = attachments.files
    .filter((file) => file.mediaType?.startsWith("image/"))
    .map((file, index) => ({ src: file.url ?? "", alt: file.filename || `Image ${index + 1}` }));

  return (
    <PromptInputHeader>
      {failure && (
        <p className="mb-2 text-destructive text-xs" role="status">
          {failure}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {attachments.files.map((file) => (
          <AttachmentChip
            file={file}
            key={file.id}
            onRemove={() => {
              forgetWorkspaceUpload(file.id);
              attachments.remove(file.id);
            }}
            onView={() => {
              const index = attachments.files
                .filter((item) => item.mediaType?.startsWith("image/"))
                .findIndex((item) => item.id === file.id);
              if (index >= 0) setViewerIndex(index);
            }}
          />
        ))}
      </div>
      {viewerIndex !== null && viewerIndex >= 0 && pictures.length > 0 && (
        <ImageLightbox
          images={pictures}
          index={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onIndexChange={setViewerIndex}
        />
      )}
    </PromptInputHeader>
  );
}
