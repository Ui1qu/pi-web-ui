const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".avif", ".ico"]);

// 常见二进制/媒体扩展名：文件浏览器里点击时不做文本预览，图片仍走图片查看器。
const BINARY_EXTENSIONS = new Set([
  ".mp4",
  ".m4v",
  ".mov",
  ".webm",
  ".mkv",
  ".avi",
  ".wmv",
  ".flv",
  ".mpg",
  ".mpeg",
  ".mp3",
  ".wav",
  ".ogg",
  ".oga",
  ".flac",
  ".m4a",
  ".aac",
  ".opus",
  ".wma",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".xz",
  ".zst",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".dat",
  ".class",
  ".jar",
  ".war",
  ".wasm",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".db",
  ".sqlite",
  ".sqlite3",
]);

const extensionOf = (path: string) => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
};

/** True when the browser can preview the file inline as an image. */
export function isImagePath(path: string): boolean {
  return IMAGE_EXTENSIONS.has(extensionOf(path));
}

/** False for known binary/media files that cannot be previewed as text. */
export function isTextPreviewPath(path: string): boolean {
  const extension = extensionOf(path);
  return !extension || !BINARY_EXTENSIONS.has(extension);
}

/**
 * URL of a workspace file served by the Pi extension. The path must be absolute and
 * inside the session cwd; `version` busts the browser cache after a refresh.
 */
export function workspaceFileUrl(path: string, options: { download?: boolean; version?: number } = {}): string {
  const params = new URLSearchParams({ path });
  if (options.download) params.set("download", "1");
  if (options.version) params.set("v", String(options.version));
  return `/api/file?${params.toString()}`;
}
