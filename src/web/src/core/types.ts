import type { ChatStatus } from "ai";
import type { ComponentType } from "react";
import type { DilViewState } from "../../../../extensions/dil-view-state.ts";

export type ConnectionState = "connecting" | "connected" | "disconnected";
export type LightPalette = "warm-paper" | "solarized-light";
export type ThemeMode = "system" | "light" | "dark";
export type AppView = "chat" | "projects";
export type SystemTone = "info" | "success" | "error";
export type ToolState = "input-streaming" | "input-available" | "output-available" | "output-error";

export type PromptImage = {
  data: string;
  mimeType: string;
};

export type PromptCommand = {
  message: string;
  images?: PromptImage[];
  /** Workspace-relative paths of files the composer uploaded for this turn. */
  workspaceFiles?: string[];
};

export type ChatItem =
  | {
      kind: "message";
      id: string;
      role: "user" | "assistant";
      text: string;
      reasoning?: string;
      streaming?: boolean;
      copyable?: boolean;
      thinking?: boolean;
      timestamp?: number;
      cost?: number;
      images?: PromptImage[];
      /** Shown immediately after send, before Pi echoes the queued user turn. */
      optimistic?: boolean;
      /** Session entry tree node ID, used for inline editing via navigate_tree. */
      entryId?: string;
      relatedEntryIds?: string[];
      viewState?: DilViewState;
    }
  | {
      kind: "tool";
      id: string;
      name: string;
      input: unknown;
      output?: unknown;
      outputDetails?: unknown;
      exitCode?: number;
      durationMs?: number;
      outputImages?: PromptImage[];
      errorText?: string;
      state: ToolState;
      open?: boolean;
      entryId?: string;
      relatedEntryIds?: string[];
    }
  | {
      kind: "compaction";
      id: string;
      entryId?: string;
      summary: string;
      tokensBefore?: number;
      usage?: Usage;
    }
  | {
      kind: "system";
      id: string;
      text: string;
      tone?: SystemTone;
      entryId?: string;
      relatedEntryIds?: string[];
    };

export type RpcEvent = {
  type: string;
  payload?: unknown;
  message?: PiMessage;
  assistantMessageEvent?: {
    type: string;
    delta?: string;
  };
  toolCallId?: string;
  toolName?: string;
  args?: unknown;
  partialResult?: unknown;
  result?: unknown;
  durationMs?: number;
  isError?: boolean;
  name?: string;
  aborted?: boolean;
  errorMessage?: string;
  error?: string;
  method?: ExtensionDialog["method"];
  id?: string;
  title?: string;
  options?: string[];
  timeout?: number;
  placeholder?: string;
  prefill?: string;
  notifyType?: "info" | "warning" | "error";
  enabled?: boolean;
  model?: ModelInfo;
};

export type PiMessage = {
  id?: string;
  timestamp?: number;
  role: "user" | "assistant" | "toolResult" | string;
  content?: string | PiContentBlock[];
  customType?: string;
  details?: unknown;
  usage?: Usage;
  toolCallId?: string;
  toolName?: string;
  durationMs?: number;
  isError?: boolean;
};

export type PiContentBlock =
  | { type: "text"; text?: string }
  | { type: "thinking"; thinking?: string }
  | { type: "toolCall"; id?: string; name?: string; arguments?: unknown }
  | {
      type: "image";
      data?: string;
      mimeType?: string;
      source?: { data?: string; media_type?: string };
    }
  | Record<string, unknown>;

export type Usage = {
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cost?: { total?: number };
};

export type UsageTotals = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cost: number;
};

export type ContextUsage = {
  tokens: number | null;
  contextWindow: number;
  percent: number | null;
};

export type ModelInfo = {
  id: string;
  provider?: string;
  contextWindow?: number;
};

export type WsRequest = {
  type: "req";
  id: string;
  method: string;
  params?: Record<string, unknown>;
};

export type WsResponse = {
  type: "res";
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
};

export type WsEvent = {
  type: "event";
  event: string;
  payload?: Record<string, unknown>;
};

export type WsError = {
  type: "error";
  id?: string;
  code?: string;
  message: string;
};

export type StateSyncPayload = {
  liveEvents?: WsEvent[];
  entries?: SessionEntry[];
  tree?: SessionTreeNode[];
  leafId?: string | null;
  model?: ModelInfo;
  thinkingLevel?: string;
  sessionName?: string;
  sessionFile?: string;
  viewStateScope?: string;
  isStreaming?: boolean;
  compacting?: boolean;
  contextUsage?: ContextUsage | null;
};

export type SessionEntry = {
  type: string;
  id?: string;
  parentId?: string | null;
  timestamp?: string;
  customType?: string;
  message?: PiMessage;
  details?: unknown;
  data?: unknown;
  value?: unknown;
  payload?: unknown;
  summary?: string;
  tokensBefore?: number;
  label?: string;
  modelId?: string;
  provider?: string;
  thinkingLevel?: string;
  activeToolNames?: string[];
  usage?: Usage;
  [key: string]: unknown;
};

export type SessionTreeNode = {
  entry: SessionEntry;
  children: SessionTreeNode[];
  label?: string;
  labelTimestamp?: string;
};

export type ConversationTreeItem = {
  id: string;
  parentId: string | null;
  entry: SessionEntry;
  entryType: string;
  isLeaf: boolean;
  isBranchable: boolean;
  isContinuable: boolean;
  continueTargetId?: string;
  label?: string;
  text: string;
  detail?: string;
  depth: number;
  connectorColumns: Array<{ key: string; state: "line" | "blank" }>;
  connectorKind: "none" | "middle" | "last" | "line" | "blank";
  isExpandable: boolean;
  isExpanded: boolean;
  hiddenChildCount: number;
  childCount: number;
  isSearchMatch: boolean;
  order: number;
};

export type GitChangedFile = {
  path: string;
  previousPath?: string;
  additions: number;
  deletions: number;
  untracked?: true;
  status: string;
};

export type GitStatusResult = {
  isRepo: boolean;
  branch: string | null;
  hasChanges: boolean;
  additions: number;
  deletions: number;
  untracked?: number;
  files?: GitChangedFile[];
};

export type GitDiffResult = {
  isRepo: boolean;
  branch: string | null;
  diff: string;
  omitted?: string;
};

export type GitDiffPanelTab = {
  id: "git-diff";
  kind: "git-diff";
  title: string;
  branch: string | null;
  files?: GitChangedFile[];
  isRepo?: boolean;
  loading?: boolean;
  error?: string;
  updatedAt: number;
};

/** One entry of a workspace directory listing. Paths are absolute on the Pi host. */
export type FileTreeEntry = {
  path: string;
  name: string;
  isDirectory: boolean;
  size: number | null;
  mtime: number;
};

export type FileListResult = {
  /** Absolute path of the listed directory. */
  path: string;
  items: FileTreeEntry[];
};

export type FilesDirectoryState = {
  items: FileTreeEntry[];
  loading: boolean;
  error?: string;
};

export type FilesView = "list" | "icons";

export type FilesPanelTab = {
  id: "files";
  kind: "files";
  title: string;
  /** Absolute workspace root; null until the first listing resolves it. */
  root: string | null;
  /** Directory listings keyed by absolute directory path. */
  dirs: Record<string, FilesDirectoryState>;
  /** Expanded directory paths, used by the list view. */
  expanded: string[];
  /** List (tree) or icons (browse one directory at a time). */
  view: FilesView;
  /** Directory shown in the icons view; null means the workspace root. */
  path: string | null;
  updatedAt: number;
};

export type ImagePanelTab = {
  id: `image:${string}`;
  kind: "image";
  title: string;
  /** Absolute path of the image on the Pi host. */
  path: string;
  size: number | null;
  /** Bumped on refresh so the browser reloads the file instead of its cache. */
  version: number;
  updatedAt: number;
};

export type RightPanelTab = GitDiffPanelTab | FilesPanelTab | ImagePanelTab | import("./lens-client").LensPanelTab;

export type ExtensionDialog = {
  id: string;
  method: "select" | "confirm" | "input" | "editor" | "notify";
  title?: string;
  message?: string;
  options?: string[];
  timeout?: number;
  placeholder?: string;
  prefill?: string;
  notifyType?: "info" | "warning" | "error";
};

export type CommandAction = {
  label: string;
  desc: string;
  icon: ComponentType<{ className?: string }>;
  action: () => void;
};

export type ChatSubmitStatus = ChatStatus;

export type UiCommandMode = "native" | "dispatch" | "terminal";

/** A slash command the composer can insert or run. */
export type UiCommand = {
  name: string;
  description?: string;
  args?: string;
  group?: string;
  source?: "builtin" | "extension" | "prompt" | "skill";
  mode?: UiCommandMode;
  takesArgs?: boolean;
};

/** One `@` file suggestion. */
export type FileMatch = {
  path: string;
  name: string;
  dir: string;
};

export type SessionSummary = {
  path: string;
  name?: string;
  preview?: string;
  cwd?: string;
  updatedAt?: number;
  current?: boolean;
};

/** Result of `run_command`. */
export type RunCommandResult = {
  /** Machine-readable reason the browser should localize itself. */
  code?: "terminal-only";
  handled?: boolean;
  message?: string;
  action?: "open-model-picker" | "open-settings" | "open-session-picker" | "copy";
  text?: string;
  path?: string;
  sessions?: SessionSummary[];
};
