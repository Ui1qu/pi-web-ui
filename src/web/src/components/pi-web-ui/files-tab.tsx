import {
  ChevronDownIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  ImageIcon,
  LayoutGridIcon,
  ListIcon,
  LoaderCircleIcon,
  SearchIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { isImagePath, isTextPreviewPath, workspaceFileUrl } from "../../core/file-url";
import { useStrings } from "../../core/i18n";
import { openLensFile } from "../../core/lens-client";
import { usePiWebUiStore } from "../../core/store";
import type { FileMatch, FilesPanelTab, FileTreeEntry } from "../../core/types";

const INDENT = 12;

type TreeRow =
  | { key: string; kind: "dir"; path: string; name: string; depth: number; expanded: boolean; loading: boolean }
  | { key: string; kind: "file"; path: string; name: string; depth: number; size: number | null; image: boolean }
  | { key: string; kind: "note"; depth: number; text: string; error: boolean; loading?: boolean; empty?: boolean };

type SearchState = { status: "idle" | "loading" | "ready"; query: string; matches: FileMatch[] };

const IDLE_SEARCH: SearchState = { status: "idle", query: "", matches: [] };

const rowClass =
  "flex min-w-0 flex-1 items-center gap-1 rounded-sm py-1 pr-1 text-left text-sm hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none";

const tileButtonClass =
  "flex w-full flex-col items-center gap-1 rounded-md p-2 text-center hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none";

/**
 * Workspace file browser shown in the right panel. It offers a lazy tree (`list`) and a
 * one-directory-at-a-time icon grid (`icons`); clicking a file opens it in a Lens tab
 * (text) or an image preview, and every entry exposes a download action. Typing in the
 * filter searches the whole workspace instead of the loaded directories only.
 */
export default function FilesTab({ tab }: { tab: FilesPanelTab }) {
  const t = useStrings();
  const send = usePiWebUiStore((state) => state.send);
  const connection = usePiWebUiStore((state) => state.connection);
  const toggleFilesDirectory = usePiWebUiStore((state) => state.toggleFilesDirectory);
  const openFilesDirectory = usePiWebUiStore((state) => state.openFilesDirectory);
  const setFilesView = usePiWebUiStore((state) => state.setFilesView);
  const openImageFile = usePiWebUiStore((state) => state.openImageFile);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>(IDLE_SEARCH);
  const [notice, setNotice] = useState("");

  const trimmed = query.trim();
  const rows = useMemo(() => buildRows(tab), [tab]);
  const currentDir = tab.path && tab.dirs[tab.path] ? tab.path : tab.root;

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

  const openFile = (path: string, size?: number | null) => {
    if (isImagePath(path)) {
      setNotice("");
      openImageFile(path, size ?? null);
      return;
    }
    if (!isTextPreviewPath(path)) {
      setNotice(t.files.notTextPreview);
      return;
    }
    setNotice("");
    void openLensFile({ path, first: 1, last: 1 }, { knownPath: path });
  };

  const absolutePath = (relative: string) => (tab.root ? `${tab.root}/${relative}` : relative);
  const searching = trimmed.length > 0;

  return (
    <section aria-label={t.files.ariaLabel} className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2 border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            {tab.view === "icons" ? (
              <Breadcrumbs
                root={tab.root}
                current={currentDir}
                onNavigate={openFilesDirectory}
                rootLabel={t.files.workspaceRoot}
              />
            ) : (
              <div
                className="truncate font-mono text-muted-foreground text-xs"
                title={tab.root ?? t.files.workspaceRoot}
              >
                {tab.root ?? t.files.workspaceRoot}
              </div>
            )}
          </div>
          <div
            aria-label={t.files.viewMode}
            className="flex shrink-0 items-center gap-0.5 rounded-md bg-muted/60 p-0.5"
            role="group"
          >
            {(
              [
                { view: "list", label: t.files.listView, Icon: ListIcon },
                { view: "icons", label: t.files.iconsView, Icon: LayoutGridIcon },
              ] as const
            ).map(({ view, label, Icon }) => (
              <button
                aria-label={label}
                aria-pressed={tab.view === view}
                className={cn(
                  "grid size-6 place-items-center rounded-sm text-muted-foreground hover:text-foreground",
                  tab.view === view && "bg-card text-foreground shadow-xs",
                )}
                key={view}
                onClick={() => setFilesView(view)}
                title={label}
                type="button"
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
        </div>
        {notice ? (
          <p className="text-muted-foreground text-xs" role="status">
            {notice}
          </p>
        ) : null}
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label={t.files.filterLabel}
            className="h-8 pl-7 text-sm"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.files.filterPlaceholder}
            type="search"
            value={query}
          />
        </div>
      </div>

      <div
        className={cn("min-h-0 flex-1 overflow-auto", tab.view === "icons" && !searching ? "p-2" : "py-1")}
        role={tab.view === "icons" && !searching ? "list" : "tree"}
      >
        {searching ? (
          <SearchRows
            query={trimmed}
            search={search}
            onOpen={(match) => openFile(absolutePath(match.path))}
            downloadPath={absolutePath}
          />
        ) : tab.view === "icons" ? (
          <IconGrid tab={tab} dirPath={currentDir} onOpenDirectory={openFilesDirectory} onOpenFile={openFile} />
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
                  {row.loading && <LoaderCircleIcon className="size-3 animate-spin" />}
                  <span className="truncate">
                    {row.loading ? t.files.loading : row.empty ? t.files.emptyFolder : row.text}
                  </span>
                </div>
              );
            }
            const pad = { paddingLeft: 8 + row.depth * INDENT };
            if (row.kind === "dir") {
              return (
                <div className="group flex items-center" key={row.key} style={pad}>
                  <button
                    aria-expanded={row.expanded}
                    aria-level={row.depth + 1}
                    className={rowClass}
                    onClick={() => toggleFilesDirectory(row.path)}
                    role="treeitem"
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
                  <DownloadLink name={row.name} path={row.path} />
                </div>
              );
            }
            return (
              <div className="group flex items-center" key={row.key} style={pad}>
                <button
                  aria-level={row.depth + 1}
                  className={rowClass}
                  onClick={() => openFile(row.path, row.size)}
                  role="treeitem"
                  title={row.path}
                  type="button"
                >
                  <span className="size-3.5 shrink-0" />
                  {row.image ? (
                    <ImageIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <FileIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{row.name}</span>
                </button>
                <DownloadLink name={row.name} path={row.path} />
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function Breadcrumbs({
  root,
  current,
  rootLabel,
  onNavigate,
}: {
  root: string | null;
  current: string | null;
  rootLabel: string;
  onNavigate: (path: string) => void;
}) {
  const relative = root && current?.startsWith(root) ? current.slice(root.length).replace(/^\//, "") : "";
  const segments = relative ? relative.split("/").filter(Boolean) : [];
  const label = root ? (root.split("/").filter(Boolean).at(-1) ?? rootLabel) : rootLabel;

  return (
    <nav aria-label={rootLabel} className="flex min-w-0 items-center gap-0.5 overflow-hidden text-xs">
      <button
        className="shrink-0 truncate rounded px-1 py-0.5 font-mono text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        onClick={() => root && onNavigate(root)}
        title={root ?? rootLabel}
        type="button"
      >
        {label}
      </button>
      {segments.map((segment, index) => {
        const path = [root, ...segments.slice(0, index + 1)].filter(Boolean).join("/");
        const last = index === segments.length - 1;
        return (
          <span className="flex min-w-0 items-center gap-0.5" key={path}>
            <ChevronRightIcon aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
            <button
              className={cn(
                "min-w-0 truncate rounded px-1 py-0.5 font-mono hover:bg-muted/60",
                last ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => onNavigate(path)}
              title={path}
              type="button"
            >
              {segment}
            </button>
          </span>
        );
      })}
    </nav>
  );
}

function IconGrid({
  tab,
  dirPath,
  onOpenDirectory,
  onOpenFile,
}: {
  tab: FilesPanelTab;
  dirPath: string | null;
  onOpenDirectory: (path: string) => void;
  onOpenFile: (path: string, size?: number | null) => void;
}) {
  const t = useStrings();
  const dir = dirPath ? tab.dirs[dirPath] : undefined;

  if (!dir) {
    return (
      <div className="flex items-center gap-2 px-3 py-1 text-muted-foreground text-sm" role="status">
        <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin" />
        {t.files.loading}
      </div>
    );
  }
  if (dir.error) {
    return (
      <p className="px-3 py-1 text-destructive text-sm" role="status">
        {dir.error}
      </p>
    );
  }
  if (dir.items.length === 0) {
    return (
      <p className="px-3 py-1 text-muted-foreground text-sm" role="status">
        {dir.loading ? t.files.loading : t.files.emptyFolder}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
      {dir.items.map((item: FileTreeEntry) => (
        <div className="group relative min-w-0" key={item.path} role="listitem">
          <button
            aria-label={item.name}
            className={tileButtonClass}
            onClick={() => (item.isDirectory ? onOpenDirectory(item.path) : onOpenFile(item.path, item.size))}
            title={item.path}
            type="button"
          >
            {item.isDirectory ? (
              <FolderIcon aria-hidden="true" className="size-8 text-muted-foreground" />
            ) : isImagePath(item.path) ? (
              <img alt="" className="size-8 rounded-sm object-cover" loading="lazy" src={workspaceFileUrl(item.path)} />
            ) : (
              <FileIcon aria-hidden="true" className="size-8 text-muted-foreground" />
            )}
            <span className="line-clamp-2 w-full break-all text-center text-xs leading-tight">{item.name}</span>
          </button>
          <DownloadLink className="absolute top-0.5 right-0.5 bg-popover/80" name={item.name} path={item.path} />
        </div>
      ))}
    </div>
  );
}

function DownloadLink({ className, name, path }: { className?: string; name: string; path: string }) {
  const t = useStrings();
  return (
    <a
      aria-label={t.files.download(name)}
      className={cn(
        "shrink-0 rounded p-1 text-muted-foreground opacity-100 transition-opacity hover:bg-background hover:text-foreground [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100",
        className,
      )}
      download={name}
      href={workspaceFileUrl(path, { download: true })}
      title={t.files.download(name)}
    >
      <DownloadIcon aria-hidden="true" className="size-3.5" />
    </a>
  );
}

function SearchRows({
  search,
  query,
  onOpen,
  downloadPath,
}: {
  search: SearchState;
  query: string;
  onOpen: (match: FileMatch) => void;
  downloadPath: (relative: string) => string;
}) {
  const t = useStrings();
  if (search.status === "loading") {
    return (
      <div className="flex items-center gap-2 px-3 py-1 text-muted-foreground text-sm" role="status">
        <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin" />
        {t.files.searching}
      </div>
    );
  }
  if (search.matches.length === 0) {
    return (
      <div className="px-3 py-1 text-muted-foreground text-sm" role="status">
        {t.files.noMatches(search.query || query)}
      </div>
    );
  }
  return (
    <>
      {search.matches.map((match) => (
        <div className="group flex items-center pl-3" key={match.path}>
          <button
            className="flex min-w-0 flex-1 items-baseline gap-2 rounded-sm py-1 pr-1 text-left hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
            onClick={() => onOpen(match)}
            role="treeitem"
            title={match.path}
            type="button"
          >
            <span className="truncate text-sm">{match.name}</span>
            <span className="truncate text-muted-foreground text-xs">{match.dir}</span>
          </button>
          <DownloadLink name={match.name} path={downloadPath(match.path)} />
        </div>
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
      rows.push(
        dir.loading
          ? { key: `note:${path}`, kind: "note", depth, text: "", error: false, loading: true }
          : { key: `note:${path}`, kind: "note", depth, text: "", error: false, empty: true },
      );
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
        rows.push({
          key: `file:${item.path}`,
          kind: "file",
          path: item.path,
          name: item.name,
          depth,
          size: item.size,
          image: isImagePath(item.path),
        });
      }
    }
  };

  if (tab.root && tab.dirs[tab.root]) {
    visit(tab.root, 0);
  } else if (tab.root) {
    rows.push({ key: "note:root", kind: "note", depth: 0, text: "", error: false, loading: true });
  } else {
    const pending = tab.dirs[""];
    rows.push(
      pending?.error
        ? { key: "note:root", kind: "note", depth: 0, text: pending.error, error: true }
        : { key: "note:root", kind: "note", depth: 0, text: "", error: false, loading: true },
    );
  }
  return rows;
}
