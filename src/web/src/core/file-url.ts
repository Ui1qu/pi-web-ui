const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".avif", ".ico"]);

const extensionOf = (path: string) => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
};

/** True when the browser can preview the file inline as an image. */
export function isImagePath(path: string): boolean {
  return IMAGE_EXTENSIONS.has(extensionOf(path));
}

/**
 * URL of a workspace file served by the Pi extension. The path must be absolute and
 * inside the session cwd; `version` busts the browser cache after a refresh.
 */
export function workspaceFileUrl(
  path: string,
  options: { download?: boolean; version?: number } = {},
): string {
  const params = new URLSearchParams({ path });
  if (options.download) params.set("download", "1");
  if (options.version) params.set("v", String(options.version));
  return `/api/file?${params.toString()}`;
}
