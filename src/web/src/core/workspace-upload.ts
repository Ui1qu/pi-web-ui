import { useSyncExternalStore } from "react";

import { strings } from "./i18n";

/**
 * Files dropped into the composer are stored in the conversation workspace, not
 * inside the prompt frame. The browser uploads them as they are attached and
 * the prompt then only carries their paths, so a message can hold as many
 * attachments as the model context allows and the agent can read them with its
 * own tools.
 */
export type WorkspaceFile = {
  path: string;
  name: string;
  size: number;
  contentType: string;
};

export type WorkspaceUpload = {
  status: "uploading" | "done" | "error";
  /** Percent of the request body the browser has sent so far. */
  progress: number;
  file?: WorkspaceFile;
  error?: string;
};

/**
 * Extensions the backend accepts. The list is mirrored here so a dropped file
 * with a wrong type is refused in the composer immediately, instead of after a
 * request round trip (the server still validates: it is the authority).
 */
const WORKSPACE_UPLOAD_EXTENSIONS = new Set([
  // images
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".bmp",
  ".svg",
  ".avif",
  ".ico",
  // documents and data
  ".pdf",
  ".txt",
  ".md",
  ".markdown",
  ".csv",
  ".tsv",
  ".json",
  ".jsonl",
  ".yaml",
  ".yml",
  ".toml",
  ".ini",
  ".cfg",
  ".conf",
  ".env",
  ".log",
  ".xml",
  ".diff",
  ".patch",
  ".rtf",
  // office documents
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp",
  // archives
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".xz",
  ".zst",
  // web and code
  ".html",
  ".htm",
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".ts",
  ".tsx",
  ".vue",
  ".svelte",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".kts",
  ".c",
  ".cc",
  ".cpp",
  ".h",
  ".hpp",
  ".cs",
  ".rb",
  ".php",
  ".swift",
  ".sh",
  ".bash",
  ".zsh",
  ".ps1",
  ".sql",
  ".ipynb",
]);

/** Extensions the picker offers, as an `accept` list for the file dialog. */
export const WORKSPACE_UPLOAD_ACCEPT = [...WORKSPACE_UPLOAD_EXTENSIONS].join(",");

/** The extension of a file name, lower-cased, or "" when it has none. */
export function workspaceUploadExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

export function isWorkspaceUploadAllowed(name: string): boolean {
  return WORKSPACE_UPLOAD_EXTENSIONS.has(workspaceUploadExtension(name));
}

const uploads = new Map<string, WorkspaceUpload>();
const tasks = new Map<string, Promise<WorkspaceFile>>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

/** Bumped on every change; React subscribes to it via useSyncExternalStore. */
export function workspaceUploadVersion(): number {
  return version;
}

function setState(id: string, state: WorkspaceUpload) {
  uploads.set(id, state);
  emit();
}

/** The conversation the iframe shows, from the URL the host opened it with. */
export function workspaceConversationId(): string | null {
  if (typeof location === "undefined") return null;
  return new URL(location.href).searchParams.get("conversation");
}

export function subscribeWorkspaceUploads(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function workspaceUpload(id: string): WorkspaceUpload | undefined {
  return uploads.get(id);
}

function post(file: File, id: string): Promise<WorkspaceFile> {
  const conversation = workspaceConversationId();
  if (!conversation) return Promise.reject(new Error(strings().errors.uploadUnavailable));
  return new Promise<WorkspaceFile>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/v1/pi/conversations/${encodeURIComponent(conversation)}/workspace/files`);
    request.withCredentials = true;
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total === 0) return;
      setState(id, { status: "uploading", progress: Math.round((event.loaded / event.total) * 100) });
    };
    request.onerror = () => reject(new Error(strings().errors.uploadFailed));
    request.onload = () => {
      let payload: { code?: number; msg?: string; data?: WorkspaceFile } = {};
      try {
        payload = JSON.parse(request.responseText) as typeof payload;
      } catch {
        // Non-JSON bodies mean the request never reached the handler (proxy page).
      }
      if (request.status >= 200 && request.status < 300 && payload.code === 0 && payload.data) {
        resolve(payload.data);
        return;
      }
      // A missing route answers with the host's 404 page, not our envelope: that
      // means the backend predates the upload endpoint (or the dev proxy has no
      // /api route), so say so instead of a generic failure.
      const missing = payload.code === undefined && (request.status === 404 || request.responseText === "");
      const message = payload.msg || (missing ? strings().errors.uploadEndpointMissing : strings().errors.uploadFailed);
      console.warn("[pi-web-ui] workspace upload failed", request.status, message);
      reject(new Error(message));
    };
    const form = new FormData();
    form.append("file", file, file.name);
    request.send(form);
  });
}

/**
 * startWorkspaceUpload uploads the blob behind an attachment. The composer keeps
 * only a blob URL, so the bytes are read back from it; both the object URL and
 * the workspace copy then preview the same picture.
 */
export function startWorkspaceUpload(
  id: string,
  attachment: { url?: string; filename?: string; mediaType?: string },
): void {
  if (tasks.has(id) || !attachment.url) return;
  const name = attachment.filename || "file";
  // Refuse the wrong type before spending a request on it; the message names the
  // extension so a mislabelled drop is easy to spot.
  if (!isWorkspaceUploadAllowed(name)) {
    const extension = workspaceUploadExtension(name);
    setState(id, { status: "error", progress: 0, error: strings().errors.uploadUnsupported(extension) });
    tasks.set(
      id,
      Promise.reject(new Error(strings().errors.uploadUnsupported(extension))).catch((error) => {
        throw error;
      }),
    );
    return;
  }
  setState(id, { status: "uploading", progress: 0 });
  const task = (async () => {
    const blob = await (await fetch(attachment.url as string)).blob();
    const file = new File([blob], name, { type: attachment.mediaType || blob.type || "application/octet-stream" });
    const uploaded = await post(file, id);
    setState(id, { status: "done", progress: 100, file: uploaded });
    return uploaded;
  })().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : strings().errors.uploadFailed;
    setState(id, { status: "error", progress: 0, error: message });
    throw error;
  });
  tasks.set(id, task);
  // A failed upload is reported by the chip; nobody has to await it to see that.
  task.catch(() => {});
}

/** Resolves with the stored file once its upload finished, rejecting on failure. */
export function whenWorkspaceUploaded(id: string): Promise<WorkspaceFile> {
  const task = tasks.get(id);
  if (task) return task;
  return Promise.reject(new Error(strings().errors.uploadUnavailable));
}

/** Forgets finished uploads that no longer belong to an attachment on screen. */
export function pruneWorkspaceUploads(keep: Iterable<string>): void {
  const keepIds = new Set(keep);
  let changed = false;
  for (const id of uploads.keys()) {
    if (keepIds.has(id)) continue;
    uploads.delete(id);
    tasks.delete(id);
    changed = true;
  }
  if (changed) emit();
}

/** Drops the bookkeeping for an attachment the member removed or sent. */
export function forgetWorkspaceUpload(id: string): void {
  if (!uploads.delete(id)) return;
  tasks.delete(id);
  emit();
}

/** Re-renders the caller whenever any upload changes. */
export function useWorkspaceUploadVersion(): number {
  return useSyncExternalStore(subscribeWorkspaceUploads, workspaceUploadVersion, workspaceUploadVersion);
}

/** Upload state of one attachment, kept live by re-reading the version. */
export function useWorkspaceUpload(id: string): WorkspaceUpload | undefined {
  useSyncExternalStore(subscribeWorkspaceUploads, workspaceUploadVersion, workspaceUploadVersion);
  return workspaceUpload(id);
}
