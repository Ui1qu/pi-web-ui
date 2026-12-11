/**
 * Slash-command catalog, workspace file search, and session discovery.
 *
 * The catalog marks every built-in command with how the web UI can run it:
 *
 * - `native`   — the mirror server implements it (session control, model, export, ...)
 * - `dispatch` — send the text back through Pi as a real slash command
 *                (extension commands, prompt templates, skills)
 * - `terminal` — only the TUI can run it (dialogs, OAuth, uploads, ...)
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

export type CommandMode = "native" | "dispatch" | "terminal";
export type CommandSource = "builtin" | "extension" | "prompt" | "skill";

export type UiCommand = {
  name: string;
  description: string;
  /** Argument placeholder shown after the command name. */
  args?: string;
  group: string;
  source: CommandSource;
  mode: CommandMode;
  /** Whether the command accepts a free-form argument. */
  takesArgs?: boolean;
};

export const BUILTIN_COMMANDS: UiCommand[] = [
  // Context
  {
    name: "compact",
    description: "Compact the context to save tokens",
    args: "[instructions]",
    group: "Context",
    source: "builtin",
    mode: "native",
    takesArgs: true,
  },
  {
    name: "session",
    description: "Show session information and statistics",
    group: "Context",
    source: "builtin",
    mode: "native",
  },
  {
    name: "copy",
    description: "Copy the last assistant message",
    group: "Context",
    source: "builtin",
    mode: "native",
  },
  // Models and settings
  {
    name: "model",
    description: "Select a model (opens the picker without arguments)",
    args: "[provider/model]",
    group: "Models",
    source: "builtin",
    mode: "native",
    takesArgs: true,
  },
  {
    name: "thinking",
    description: "Set the thinking level",
    args: "[off|minimal|low|medium|high|xhigh]",
    group: "Models",
    source: "builtin",
    mode: "native",
    takesArgs: true,
  },
  {
    name: "scoped-models",
    description: "Show the models scoped to this session",
    group: "Models",
    source: "builtin",
    mode: "native",
  },
  {
    name: "settings",
    description: "Open the settings panel",
    group: "Models",
    source: "builtin",
    mode: "native",
  },
  {
    name: "login",
    description: "Add provider authentication (terminal only)",
    args: "[provider]",
    group: "Models",
    source: "builtin",
    mode: "terminal",
    takesArgs: true,
  },
  {
    name: "logout",
    description: "Remove provider authentication (terminal only)",
    group: "Models",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "llama",
    description: "Manage llama.cpp router models (terminal only)",
    group: "Models",
    source: "builtin",
    mode: "terminal",
  },
  // Sessions
  {
    name: "new",
    description: "Start a new session (terminal only)",
    group: "Session",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "resume",
    description: "Resume another session (terminal only)",
    args: "[path|index]",
    group: "Session",
    source: "builtin",
    mode: "terminal",
    takesArgs: true,
  },
  {
    name: "name",
    description: "Set the session name",
    args: "[name]",
    group: "Session",
    source: "builtin",
    mode: "native",
    takesArgs: true,
  },
  {
    name: "tree",
    description: "Navigate the session tree (terminal only)",
    group: "Session",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "fork",
    description: "Fork from an earlier user message (terminal only)",
    group: "Session",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "clone",
    description: "Duplicate the current session here (terminal only)",
    group: "Session",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "import",
    description: "Import a JSONL session (terminal only)",
    args: "<path>",
    group: "Session",
    source: "builtin",
    mode: "terminal",
    takesArgs: true,
  },
  // Export and share
  {
    name: "export",
    description: "Export the session as HTML",
    args: "[path]",
    group: "Export",
    source: "builtin",
    mode: "native",
    takesArgs: true,
  },
  {
    name: "share",
    description: "Upload the session and get a viewer link (terminal only)",
    group: "Export",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "bug",
    description: "Prepare a private bug report (terminal only)",
    args: "[description]",
    group: "Export",
    source: "builtin",
    mode: "terminal",
    takesArgs: true,
  },
  // Runtime
  {
    name: "reload",
    description: "Reload extensions, skills, prompts, themes, and context files (terminal only)",
    group: "Runtime",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "mcp",
    description: "List MCP servers (management stays in the terminal)",
    group: "Runtime",
    source: "builtin",
    mode: "native",
  },
  {
    name: "changelog",
    description: "Show recent changelog entries",
    group: "Runtime",
    source: "builtin",
    mode: "native",
  },
  {
    name: "hotkeys",
    description: "Show keyboard shortcuts",
    group: "Runtime",
    source: "builtin",
    mode: "native",
  },
  {
    name: "trust",
    description: "Save a project trust decision (terminal only)",
    group: "Runtime",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "quit",
    description: "Quit Pi (terminal only)",
    group: "Runtime",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "webui",
    description: "Open Pi Web UI from the terminal",
    group: "Runtime",
    source: "builtin",
    mode: "terminal",
  },
  {
    name: "webui-stop",
    description: "Stop the Pi Web UI server from the terminal",
    group: "Runtime",
    source: "builtin",
    mode: "terminal",
  },
];

export const BUILTIN_BY_NAME = new Map(BUILTIN_COMMANDS.map((command) => [command.name, command]));

const GROUP_BY_SOURCE: Record<Exclude<CommandSource, "builtin">, string> = {
  extension: "Extensions",
  prompt: "Prompt templates",
  skill: "Skills",
};

export type DynamicCommand = {
  name: string;
  description?: string;
  source: "extension" | "prompt" | "skill";
};

/** Merge built-in commands with the session's extension commands, templates, and skills. */
export function mergeUiCommands(dynamic: DynamicCommand[]): UiCommand[] {
  const seen = new Set(BUILTIN_COMMANDS.map((command) => command.name));
  const extras: UiCommand[] = [];
  for (const command of dynamic) {
    if (!command.name || seen.has(command.name)) continue;
    // Internal bridge commands are not user-facing.
    if (command.name.startsWith("webui-cmd") || command.name.startsWith("webui:")) continue;
    seen.add(command.name);
    extras.push({
      name: command.name,
      description: command.description ?? "",
      group: GROUP_BY_SOURCE[command.source] ?? "Extensions",
      source: command.source,
      mode: "dispatch",
      takesArgs: true,
    });
  }
  return [...BUILTIN_COMMANDS, ...extras];
}

// ═══════════════════════════════════════
// Workspace file search (`@` mentions)
// ═══════════════════════════════════════

export type FileMatch = {
  /** Path relative to the session cwd, using forward slashes. */
  path: string;
  name: string;
  dir: string;
};

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  ".cache",
  ".turbo",
  ".venv",
  "venv",
  "__pycache__",
  "coverage",
  ".parcel-cache",
  ".Trash",
]);

type FileListCache = { cwd: string; files: string[]; at: number };
let fileListCache: FileListCache | null = null;
const FILE_LIST_TTL_MS = 30_000;

function gitListFiles(cwd: string): string[] | null {
  try {
    const output = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
      cwd,
      timeout: 10_000,
      maxBuffer: 48 * 1024 * 1024,
      encoding: "buffer",
    });
    return output
      .toString("utf8")
      .split("\0")
      .filter((entry) => entry.length > 0);
  } catch {
    return null;
  }
}

function walkFiles(cwd: string, limit = 20_000): string[] {
  const files: string[] = [];
  const walk = (dir: string, depth: number) => {
    if (depth > 8 || files.length >= limit) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= limit) return;
      if (entry.name.startsWith(".") && entry.name !== ".env") continue;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, depth + 1);
      else if (entry.isFile()) files.push(path.relative(cwd, full).split(path.sep).join("/"));
    }
  };
  walk(cwd, 0);
  return files;
}

function workspaceFiles(cwd: string): string[] {
  const now = Date.now();
  if (fileListCache && fileListCache.cwd === cwd && now - fileListCache.at < FILE_LIST_TTL_MS) {
    return fileListCache.files;
  }
  const files = gitListFiles(cwd) ?? walkFiles(cwd);
  fileListCache = { cwd, files, at: now };
  return files;
}

const isSubsequence = (needle: string, haystack: string): boolean => {
  let cursor = 0;
  for (const char of haystack) {
    if (char === needle[cursor]) cursor++;
    if (cursor === needle.length) return true;
  }
  return needle.length === 0;
};

function scoreMatch(query: string, target: string): number {
  if (!query) return 1;
  const haystack = target.toLowerCase();
  const name = haystack.slice(haystack.lastIndexOf("/") + 1);
  if (name === query) return 1000;
  if (name.startsWith(query)) return 900 - name.length;
  if (haystack.endsWith(`/${query}`)) return 800;
  const nameIndex = name.indexOf(query);
  if (nameIndex >= 0) return 700 - nameIndex;
  const index = haystack.indexOf(query);
  if (index >= 0) return 500 - index;
  if (isSubsequence(query, haystack)) return 200 - haystack.length / 10;
  return 0;
}

export function searchWorkspaceFiles(cwd: string, query: string, limit = 30): FileMatch[] {
  const needle = query.trim().toLowerCase();
  const matches: { score: number; rel: string }[] = [];
  for (const rel of workspaceFiles(cwd)) {
    if (needle && rel.length > 400) continue;
    const score = scoreMatch(needle, rel);
    if (score <= 0) continue;
    matches.push({ score, rel });
  }
  matches.sort((a, b) => b.score - a.score || a.rel.length - b.rel.length);
  return matches.slice(0, limit).map(({ rel }) => ({
    path: rel,
    name: rel.slice(rel.lastIndexOf("/") + 1),
    dir: rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "",
  }));
}

/** Invalidate the cached file list, e.g. after the agent changed files. */
export function invalidateFileListCache() {
  fileListCache = null;
}

// ═══════════════════════════════════════
// Session discovery (`/resume`)
// ═══════════════════════════════════════

export type SessionSummary = {
  path: string;
  id: string;
  cwd: string;
  name?: string;
  updatedAt: number;
  preview?: string;
  current: boolean;
};

function sessionFileSummary(file: string, currentCwd: string): SessionSummary | null {
  let fd: number | null = null;
  try {
    fd = fs.openSync(file, "r");
    const buffer = Buffer.alloc(64 * 1024);
    const read = fs.readSync(fd, buffer, 0, buffer.length, 0);
    const text = buffer.subarray(0, read).toString("utf8");
    const lines = text.split("\n");
    let header: { id?: string; cwd?: string; name?: string; timestamp?: string } | null = null;
    let name: string | undefined;
    let preview: string | undefined;
    for (const line of lines) {
      if (!line.trim()) continue;
      let entry: {
        type?: string;
        id?: string;
        cwd?: string;
        name?: string;
        timestamp?: string;
        message?: { role?: string; content?: unknown };
      };
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (entry.type === "session" && !header) {
        header = entry;
        continue;
      }
      if (entry.type === "session_info" && typeof entry.name === "string" && entry.name.trim()) {
        name = entry.name.trim();
        continue;
      }
      if (!preview && entry.type === "message" && entry.message?.role === "user") {
        const content = entry.message.content;
        const textPart =
          typeof content === "string"
            ? content
            : Array.isArray(content)
              ? content
                  .map((block) => (block && typeof block === "object" && "text" in block ? String(block.text) : ""))
                  .join(" ")
              : "";
        const trimmed = textPart.replace(/\s+/g, " ").trim();
        if (trimmed) preview = trimmed.slice(0, 120);
      }
    }
    if (!header?.id) return null;
    const stat = fs.statSync(file);
    return {
      path: file,
      id: header.id,
      cwd: header.cwd ?? "",
      name: name ?? header.name,
      updatedAt: stat.mtimeMs,
      preview,
      current: (header.cwd ?? "") === currentCwd,
    };
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

function collectSessionFiles(dir: string, depth = 0): string[] {
  if (depth > 3) return [];
  let files: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files = files.concat(collectSessionFiles(full, depth + 1));
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) files.push(full);
  }
  return files;
}

export function listSessions(
  sessionDir: string,
  currentCwd: string,
  limit = 15,
  currentSessionFile?: string | null,
): SessionSummary[] {
  const files = collectSessionFiles(sessionDir)
    .map((file) => {
      try {
        return { file, mtime: fs.statSync(file).mtimeMs };
      } catch {
        return null;
      }
    })
    .filter((entry): entry is { file: string; mtime: number } => entry !== null)
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, 80);

  const summaries: SessionSummary[] = [];
  for (const { file } of files) {
    const summary = sessionFileSummary(file, currentCwd);
    if (!summary) continue;
    if (currentSessionFile) summary.current = summary.path === currentSessionFile;
    summaries.push(summary);
  }
  summaries.sort((a, b) => Number(b.current) - Number(a.current) || b.updatedAt - a.updatedAt);
  return summaries.slice(0, limit);
}
