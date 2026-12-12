import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  RotateCcwIcon,
  RotateCwIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStrings } from "../../core/i18n";

/** One picture in the viewer: a URL the browser can load, plus its label. */
export type ViewerImage = {
  src: string;
  alt: string;
};

const MIN_SCALE = 0.5;
const MAX_SCALE = 8;
const SCALE_STEP = 1.4;
const ROTATE_STEP = 90;

/** One picture's transform: zoom, rotation and how far it was dragged. */
type View = { scale: number; rotation: number; x: number; y: number };

const IDENTITY_VIEW: View = { scale: 1, rotation: 0, x: 0, y: 0 };

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/**
 * applyZoom scales around a point (viewport coordinates) so the pixels under the
 * cursor stay put, which is what makes wheel zooming feel anchored. Without a
 * point the picture grows from its centre, as the toolbar buttons do.
 */
function applyZoom(view: View, factor: number, point?: { x: number; y: number }): View {
  const scale = clampScale(view.scale * factor);
  if (scale === view.scale) return view;
  if (!point) return { ...view, scale };
  const centreX = point.x - window.innerWidth / 2;
  const centreY = point.y - window.innerHeight / 2;
  const ratio = scale / view.scale;
  return {
    scale,
    rotation: view.rotation,
    x: centreX - (centreX - view.x) * ratio,
    y: centreY - (centreY - view.y) * ratio,
  };
}

/** file name for the download link: the alt text, or the URL's last segment. */
function downloadName(image: ViewerImage): string {
  const label = image.alt.trim();
  if (label && /\.[a-z0-9]{1,5}$/i.test(label)) return label;
  const segment = image.src.split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? "";
  const extension = /\.[a-z0-9]{1,5}$/i.exec(segment)?.[0] ?? ".png";
  return `${label || segment || "image"}${extension}`;
}

/**
 * ImageLightbox opens one picture full screen with the tools people expect from
 * the rest of the product: zoom, rotate, download and, when the strip carries
 * several pictures, arrows that walk them without closing the viewer. The mask
 * closes it, Escape cancels, and arrows/plus/minus work from the keyboard.
 */
export function ImageLightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: ViewerImage[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const t = useStrings().image;
  const total = images.length;
  const safeIndex = Math.min(Math.max(index, 0), Math.max(total - 1, 0));
  const image = images[safeIndex];
  const [view, setView] = useState<View>(IDENTITY_VIEW);
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; startX: number; startY: number } | null>(null);

  const reset = useCallback(() => setView(IDENTITY_VIEW), []);

  // Moving to another picture starts from a clean transform; keeping the zoom of
  // the previous picture would show the next one cropped for no reason.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset must run again on each index change, not only when reset itself changes
  useEffect(reset, [safeIndex, reset]);

  useEffect(() => {
    const zoom = (factor: number) => setView((current) => applyZoom(current, factor));
    const step = (delta: number) => {
      if (total < 2) return;
      onIndexChange((safeIndex + delta + total) % total);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      switch (event.key) {
        case "Escape":
          event.preventDefault();
          onClose();
          break;
        case "ArrowLeft":
          event.preventDefault();
          step(-1);
          break;
        case "ArrowRight":
          event.preventDefault();
          step(1);
          break;
        case "+":
        case "=":
          event.preventDefault();
          zoom(SCALE_STEP);
          break;
        case "-":
        case "_":
          event.preventDefault();
          zoom(1 / SCALE_STEP);
          break;
        case "0":
          event.preventDefault();
          reset();
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, onIndexChange, reset, safeIndex, total]);

  // The wheel listener has to be non-passive, otherwise preventDefault cannot
  // stop the page from scrolling behind the viewer.
  useEffect(() => {
    if (!overlay) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      // Trackpad pinches arrive as ctrl+wheel with much smaller deltas.
      const factor = Math.exp(-event.deltaY / (event.ctrlKey ? 250 : 600));
      setView((current) => applyZoom(current, factor, { x: event.clientX, y: event.clientY }));
    };
    overlay.addEventListener("wheel", onWheel, { passive: false });
    return () => overlay.removeEventListener("wheel", onWheel);
  }, [overlay]);

  if (!image) return null;

  const step = (delta: number) => onIndexChange((safeIndex + delta + total) % total);
  const zoomBy = (factor: number) => setView((current) => applyZoom(current, factor));
  const zoomed = view.scale !== 1 || view.rotation !== 0 || view.x !== 0 || view.y !== 0;

  const onPointerDown = (event: React.PointerEvent<HTMLImageElement>) => {
    if (event.button !== 0) return;
    drag.current = { pointer: event.pointerId, x: view.x, y: view.y, startX: event.clientX, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLImageElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    setView((state) => ({
      ...state,
      x: current.x + event.clientX - current.startX,
      y: current.y + event.clientY - current.startY,
    }));
  };
  const endDrag = (event: React.PointerEvent<HTMLImageElement>) => {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const tool =
    "grid size-9 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80";

  return createPortal(
    <div
      aria-label={t.viewer}
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/45 p-6"
      ref={setOverlay}
      role="dialog"
    >
      <div aria-hidden="true" className="absolute inset-0 cursor-zoom-out" onMouseDown={onClose} />
      <img
        alt={image.alt}
        className="relative max-h-[calc(100dvh-8rem)] max-w-[calc(100vw-9rem)] cursor-grab touch-none object-contain shadow-2xl select-none active:cursor-grabbing"
        draggable={false}
        onDoubleClick={reset}
        onPointerCancel={endDrag}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        src={image.src}
        style={{ transform: `translate(${view.x}px, ${view.y}px) rotate(${view.rotation}deg) scale(${view.scale})` }}
      />
      {total > 1 && (
        <>
          <button
            aria-label={t.previous}
            className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
            onClick={() => step(-1)}
            title={t.previous}
            type="button"
          >
            <ChevronLeftIcon className="size-6" />
          </button>
          <button
            aria-label={t.next}
            className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
            onClick={() => step(1)}
            title={t.next}
            type="button"
          >
            <ChevronRightIcon className="size-6" />
          </button>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-black/35 px-2.5 py-0.5 text-white text-xs tabular-nums">
            {t.counter(safeIndex + 1, total)}
          </div>
        </>
      )}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-black/35 p-1 backdrop-blur-sm">
        <a
          aria-label={t.download(image.alt)}
          className={tool}
          download={downloadName(image)}
          href={image.src}
          title={t.download(image.alt)}
        >
          <DownloadIcon className="size-4" />
        </a>
        <button
          aria-label={t.rotateLeft}
          className={tool}
          onClick={() => setView((state) => ({ ...state, rotation: state.rotation - ROTATE_STEP }))}
          title={t.rotateLeft}
          type="button"
        >
          <RotateCcwIcon className="size-4" />
        </button>
        <button
          aria-label={t.rotateRight}
          className={tool}
          onClick={() => setView((state) => ({ ...state, rotation: state.rotation + ROTATE_STEP }))}
          title={t.rotateRight}
          type="button"
        >
          <RotateCwIcon className="size-4" />
        </button>
        <button
          aria-label={t.zoomOut}
          className={tool}
          disabled={view.scale <= MIN_SCALE}
          onClick={() => zoomBy(1 / SCALE_STEP)}
          title={t.zoomOut}
          type="button"
        >
          <ZoomOutIcon className="size-4" />
        </button>
        <button
          aria-label={t.zoomIn}
          className={tool}
          disabled={view.scale >= MAX_SCALE}
          onClick={() => zoomBy(SCALE_STEP)}
          title={t.zoomIn}
          type="button"
        >
          <ZoomInIcon className="size-4" />
        </button>
        <button
          aria-label={t.reset}
          className={`${tool} disabled:opacity-40`}
          disabled={!zoomed}
          onClick={reset}
          title={t.reset}
          type="button"
        >
          <span className="text-[11px] leading-none">1:1</span>
        </button>
        <button aria-label={t.close} className={tool} onClick={onClose} title={t.close} type="button">
          <XIcon className="size-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
