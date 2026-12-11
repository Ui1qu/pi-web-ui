import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  LoaderCircleIcon,
  SearchIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { openLensFile } from "../../core/lens-client";
import { usePiWebUiStore } from "../../core/store";
import type { FileMatch, FilesPanelTab } from "../../core/types";

const INDENT = 12;

type TreeRow =
  | { key: string; kind: "dir"; path: string; name: string; depth: number; expanded: boolean; loading: boolean }
  | { key: string; kind: "file"; path: string; name: string; depth: number }
  | { key: string; kind: "note"; depth: number; text: string; error: boolean };

type SearchState = { status: "idle" | "loading" | "ready"; query: string; matches: FileMatch[] };

const IDLE_SEARCH: SearchState = { status: "idle", query: "", matches: [] };

/**
 * Workspace file browser shown in the right panel. Directories expand on demand and
 * clicking a file opens it in a Lens tab. Typing in the filter searches the whole
 * workspace instead of the loaded directories only.
 */
export default function FilesTab({ tab }: { tab: FilesPanelTab }) {
  const send = usePiWebUiStore((state) => state.send);
  const connection = usePiWebUiStore((state) => state.connection);
  const toggleFilesDirectory = usePiWebUiStore((state) => state.toggleFilesDirectory);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>(IDLE_SEARCH);

  const trimmed = query.trim();
  const rows = useMemo(() => buildRows(tab), [tab]);

  useEffect(() => {
    if (!trimmed || connection !== "connected") {
      setSearch(IDLE_SEARCH);
      return;
    }
    let cancelled = false;
    setSearch({ status: "loading", query: trimmed, matches: [] });
    const timer = setTimeout(async () => {
      try {
        const result = (await send("search_files", { query: trimmed, limit: 80 })) as
          | { files?: FileMatch[] }
          | undefined;
        if (!cancelled) setSearch({ status: "ready", query: trimmed, matches: result?.files ?? [] });
      } catch {
        if (!cancelled) setSearch({ status: "ready", query: trimmed, matches: [] });
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, send, connection]);

  const openFile = (path: string) => {
    void openLensFile({ path, first: 1, last: 1 }, { knownPath: path });
  };

  const absolutePath = (relative: string) => (tab.root ? `${tab.root}/${relative}` : relative);
  const searching = trimmed.length > 0;

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Workspace files">
      <div className="shrink-0 space-y-2 border-b px-3 py-2">
        <div className="truncate font-mono text-muted-foreground text-xs" title={tab.root ?? "Workspace root"}>
          {tab.root ?? "Workspace root"}
        </div>
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Filter files"
            className="h-8 pl-7 text-sm"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter files"
            type="search"
            value={query}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto py-1" role="tree">
        {searching ? (
          <SearchRows search={search} query={trimmed} onOpen={(match) => openFile(absolutePath(match.path))} />
        ) : (
          rows.map((row) => {
            if (row.kind === "note") {
              return (
                <div
                  className={cn(
                    "flex items-center gap-2 px-3 py-1 text-xs",
                    row.error ? "text-destructive" : "text-muted-foreground",
                  )}
                  key={row.key}
                  style={{ paddingLeft: 12 + row.depth * INDENT }}
                >
                  {!row.error && row.text === "Loading…" && <LoaderCircleIcon className="size-3 animate-spin" />}
                  <span className="truncate">{row.text}</span>
                </div>
              );
            }
            if (row.kind === "dir") {
              return (
                <button
                  aria-expanded={row.expanded}
                  aria-level={row.depth + 1}
                  className="flex w-full min-w-0 items-center gap-1 px-2 py-1 text-left text-sm hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                  key={row.key}
                  onClick={() => toggleFilesDirectory(row.path)}
                  role="treeitem"
                  style={{ paddingLeft: 8 + row.depth * INDENT }}
                  title={row.path}
                  type="button"
                >
                  {row.expanded ? (
                    <ChevronDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  {row.expanded ? (
                    <FolderOpenIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{row.name}</span>
                  {row.loading && <LoaderCircleIcon className="size-3 shrink-0 animate-spin text-muted-foreground" />}
                </button>
              );
            }
            return (
              <button
                aria-level={row.depth + 1}
                className="flex w-full min-w-0 items-center gap-1 px-2 py-1 text-left text-sm hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                key={row.key}
                onClick={() => openFile(row.path)}
                role="treeitem"
                style={{ paddingLeft: 8 + row.depth * INDENT }}
                title={row.path}
                type="button"
              >
                <span className="size-3.5 shrink-0" />
                <FileIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{row.name}</span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

function SearchRows({
  search,
  query,
  onOpen,
}: {
  search: SearchState;
  query: string;
  onOpen: (match: FileMatch) => void;
}) {
  if (search.status === "loading") {
    return (
      <div className="flex items-center gap-2 px-3 py-1 text-muted-foreground text-sm" role="status">
        <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin" />
        Searching files
      </div>
    );
  }
  if (search.matches.length === 0) {
    return (
      <div className="px-3 py-1 text-muted-foreground text-sm" role="status">
        No files match “{search.query || query}”
      </div>
    );
  }
  return (
    <>
      {search.matches.map((match) => (
        <button
          className="flex w-full min-w-0 items-baseline gap-2 px-3 py-1 text-left hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
          key={match.path}
          onClick={() => onOpen(match)}
          role="treeitem"
          title={match.path}
          type="button"
        >
          <span className="truncate text-sm">{match.name}</span>
          <span className="truncate text-muted-foreground text-xs">{match.dir}</span>
        </button>
      ))}
    </>
  );
}

function buildRows(tab: FilesPanelTab): TreeRow[] {
  const rows: TreeRow[] = [];
  const visit = (path: string, depth: number) => {
    const dir = tab.dirs[path];
    if (!dir) return;
    if (dir.error) {
      rows.push({ key: `error:${path}`, kind: "note", depth, text: dir.error, error: true });
      return;
    }
    if (dir.items.length === 0) {
      rows.push({
        key: `note:${path}`,
        kind: "note",
        depth,
        text: dir.loading ? "Loading…" : "Empty folder",
        error: false,
      });
      return;
    }
    for (const item of dir.items) {
      if (item.isDirectory) {
        const expanded = tab.expanded.includes(item.path);
        rows.push({
          key: `dir:${item.path}`,
          kind: "dir",
          path: item.path,
          name: item.name,
          depth,
          expanded,
          loading: expanded && tab.dirs[item.path]?.loading === true,
        });
        if (expanded) visit(item.path, depth + 1);
      } else {
        rows.push({ key: `file:${item.path}`, kind: "file", path: item.path, name: item.name, depth });
      }
    }
  };

  if (tab.root && tab.dirs[tab.root]) {
    visit(tab.root, 0);
  } else if (tab.root) {
    rows.push({ key: "note:root", kind: "note", depth: 0, text: "Loading…", error: false });
  } else {
    const pending = tab.dirs[""];
    rows.push(
      pending?.error
        ? { key: "note:root", kind: "note", depth: 0, text: pending.error, error: true }
        : { key: "note:root", kind: "note", depth: 0, text: "Loading…", error: false },
    );
  }
  return rows;
}
