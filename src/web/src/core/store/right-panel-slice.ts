import { strings } from "../i18n/language";
import type { FileListResult, FilesDirectoryState, FilesPanelTab, GitStatusResult } from "../types";
import type { RightPanelSlice, StoreSlice } from "./types";

const FILES_TAB_ID = "files" as const;

let gitDiffRequest = 0;

type SliceArgs = Parameters<StoreSlice<RightPanelSlice>>;
type SetState = SliceArgs[0];
type GetState = SliceArgs[1];

const findFilesTab = (get: GetState): FilesPanelTab | null => {
  const tab = get().rightPanelTabs.find((candidate) => candidate.kind === "files");
  return (tab as FilesPanelTab | undefined) ?? null;
};

const updateFilesTab = (set: SetState, update: (tab: FilesPanelTab) => FilesPanelTab) => {
  set((state) => ({
    rightPanelTabs: state.rightPanelTabs.map((tab) => (tab.kind === "files" ? update(tab) : tab)),
  }));
};

const withDirectory = (tab: FilesPanelTab, path: string, dir: FilesDirectoryState): FilesPanelTab => ({
  ...tab,
  dirs: { ...tab.dirs, [path]: dir },
});

/** Read one directory entry list. An empty path lists the current session cwd. */
const loadDirectory = async (set: SetState, get: GetState, path: string) => {
  if (!findFilesTab(get)) return;
  updateFilesTab(set, (tab) => withDirectory(tab, path, { items: tab.dirs[path]?.items ?? [], loading: true }));
  try {
    const result = (await get().send("get_files", {
      path: path || undefined,
      showHidden: true,
    })) as FileListResult;
    if (!result || typeof result.path !== "string" || !Array.isArray(result.items)) {
      throw new Error(strings().files.unexpectedListing);
    }
    const { items } = result;
    updateFilesTab(set, (tab) => {
      const dirs = { ...tab.dirs };
      delete dirs[""];
      if (path === "" && tab.root !== result.path) {
        return {
          ...tab,
          dirs: { [result.path]: { items, loading: false } },
          expanded: [],
          path: null,
          root: result.path,
          updatedAt: Date.now(),
        };
      }
      if (path && path !== result.path) delete dirs[path];
      dirs[result.path] = { items, loading: false };
      return { ...tab, dirs, root: tab.root ?? result.path, updatedAt: Date.now() };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : strings().files.readFailed;
    updateFilesTab(set, (tab) => {
      const dirs = { ...tab.dirs };
      delete dirs[""];
      const failed = path === "" && tab.root ? tab.root : path;
      return {
        ...tab,
        dirs: { ...dirs, [failed]: { items: dirs[failed]?.items ?? [], loading: false, error: message } },
      };
    });
  }
};

export const createRightPanelSlice: StoreSlice<RightPanelSlice> = (set, get) => ({
  rightPanelTabs: [],
  activeRightPanelTabId: null,
  rightPanelVisible: false,
  rightPanelHasOpened: false,

  upsertRightPanelTab: (tab, replaceId) => {
    set((state) => {
      const tabs = state.rightPanelTabs.filter((candidate) => candidate.id !== replaceId || candidate.id === tab.id);
      const rightPanelTabs = tabs.some((candidate) => candidate.id === tab.id)
        ? tabs.map((candidate) => (candidate.id === tab.id ? tab : candidate))
        : [...tabs, tab];
      const activate = !replaceId || state.activeRightPanelTabId === replaceId;
      return {
        activeRightPanelTabId: activate ? tab.id : state.activeRightPanelTabId,
        rightPanelHasOpened: true,
        rightPanelTabs,
        rightPanelVisible: replaceId ? state.rightPanelVisible : true,
      };
    });
  },

  openGitDiff: async () => {
    const request = ++gitDiffRequest;
    const status = get().gitStatus;
    get().upsertRightPanelTab({
      id: "git-diff",
      kind: "git-diff",
      title: strings().gitDiff.title,
      branch: status?.branch ?? null,
      isRepo: status?.isRepo,
      loading: true,
      updatedAt: Date.now(),
      error: undefined,
    });
    try {
      const result = (await get().send("get_git_status")) as GitStatusResult;
      if (request !== gitDiffRequest || !get().rightPanelTabs.some(({ id }) => id === "git-diff")) return;
      set((state) => ({
        gitStatus: result,
        rightPanelTabs: state.rightPanelTabs.map((tab) =>
          tab.kind === "git-diff"
            ? {
                ...tab,
                branch: result.branch,
                files: result.files,
                isRepo: result.isRepo,
                loading: false,
                updatedAt: Date.now(),
              }
            : tab,
        ),
      }));
    } catch (error) {
      if (request !== gitDiffRequest || !get().rightPanelTabs.some(({ id }) => id === "git-diff")) return;
      set((state) => ({
        rightPanelTabs: state.rightPanelTabs.map((tab) =>
          tab.kind === "git-diff"
            ? {
                ...tab,
                branch: status?.branch ?? null,
                isRepo: status?.isRepo,
                error: error instanceof Error ? error.message : strings().gitDiff.loadingFailed,
                loading: false,
                updatedAt: Date.now(),
              }
            : tab,
        ),
      }));
    }
  },

  openFiles: async () => {
    if (findFilesTab(get)) {
      set({ activeRightPanelTabId: FILES_TAB_ID, rightPanelVisible: true });
    } else {
      get().upsertRightPanelTab({
        id: FILES_TAB_ID,
        kind: "files",
        title: strings().files.title,
        root: null,
        dirs: {},
        expanded: [],
        view: "list",
        path: null,
        updatedAt: Date.now(),
      });
    }
    await loadDirectory(set, get, "");
  },

  toggleFilesDirectory: (path) => {
    const tab = findFilesTab(get);
    if (!tab) return;
    const open = tab.expanded.includes(path);
    updateFilesTab(set, (current) => ({
      ...current,
      expanded: open ? current.expanded.filter((entry) => entry !== path) : [...current.expanded, path],
    }));
    if (!open && !tab.dirs[path]) void loadDirectory(set, get, path);
  },

  setFilesView: (view) => {
    updateFilesTab(set, (tab) => ({ ...tab, view, updatedAt: Date.now() }));
  },

  openFilesDirectory: (path) => {
    const tab = findFilesTab(get);
    if (!tab) return;
    updateFilesTab(set, (current) => ({ ...current, path, updatedAt: Date.now() }));
    if (!tab.dirs[path]) void loadDirectory(set, get, path);
  },

  refreshFilesTab: async () => {
    const tab = findFilesTab(get);
    if (!tab) return;
    const expanded = tab.expanded.filter((path) => tab.dirs[path]);
    const current = tab.path && tab.dirs[tab.path] ? [tab.path] : [];
    await Promise.all([
      loadDirectory(set, get, ""),
      ...[...new Set([...expanded, ...current])].map((path) => loadDirectory(set, get, path)),
    ]);
  },

  openImageFile: (path, size) => {
    const title = path.slice(path.lastIndexOf("/") + 1) || path;
    get().upsertRightPanelTab({
      id: `image:${path}`,
      kind: "image",
      title,
      path,
      size: size ?? null,
      updatedAt: Date.now(),
      version: Date.now(),
    });
  },

  refreshRightPanelTab: (tab) => {
    if (tab.kind === "git-diff") void get().openGitDiff();
    else if (tab.kind === "files") void get().refreshFilesTab();
    else if (tab.kind === "image") get().openImageFile(tab.path, tab.size);
  },

  closeRightPanelTab: (id) => {
    set((state) => {
      const index = state.rightPanelTabs.findIndex((tab) => tab.id === id);
      const rightPanelTabs = state.rightPanelTabs.filter((tab) => tab.id !== id);
      const activeRightPanelTabId =
        state.activeRightPanelTabId !== id
          ? state.activeRightPanelTabId && rightPanelTabs.some((tab) => tab.id === state.activeRightPanelTabId)
            ? state.activeRightPanelTabId
            : (rightPanelTabs[0]?.id ?? null)
          : (rightPanelTabs[index]?.id ?? rightPanelTabs[index - 1]?.id ?? null);
      return { activeRightPanelTabId, rightPanelTabs, rightPanelVisible: rightPanelTabs.length > 0 };
    });
  },

  setActiveRightPanelTabId: (activeRightPanelTabId) => set({ activeRightPanelTabId }),
  toggleRightPanelVisible: () => set((state) => ({ rightPanelVisible: !state.rightPanelVisible })),
});
