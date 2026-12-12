import { XIcon } from "lucide-react";
import { useState } from "react";

import type { PromptImage } from "../../core/types";
import { ImageLightbox } from "./image-lightbox";

export function ImagePreviewStrip({
  images,
  onRemove,
  readonly = false,
}: {
  images?: PromptImage[];
  onRemove?: (index: number) => void;
  readonly?: boolean;
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (!images?.length) return null;

  const viewer = images.map((image, index) => ({
    src: `data:${image.mimeType};base64,${image.data}`,
    alt: `Image ${index + 1}`,
  }));

  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {viewer.map((picture, index) => {
        const label = `Image ${index + 1}`;
        return (
          <div
            className="relative size-16 rounded-md border bg-muted"
            // biome-ignore lint/suspicious/noArrayIndexKey: attachments are an ordered list and may contain the same image more than once
            key={index}
          >
            <button
              aria-label={`View ${label.toLowerCase()}`}
              className="size-full cursor-zoom-in rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => setViewerIndex(index)}
              type="button"
            >
              <img alt={label} className="size-full rounded-md object-contain" loading="lazy" src={picture.src} />
            </button>
            {!readonly && (
              <button
                aria-label={`Remove ${label.toLowerCase()}`}
                className="absolute right-1 top-1 rounded bg-background/80 p-0.5"
                onClick={() => onRemove?.(index)}
                type="button"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </div>
        );
      })}
      {viewerIndex !== null && (
        <ImageLightbox
          images={viewer}
          index={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onIndexChange={setViewerIndex}
        />
      )}
    </div>
  );
}
