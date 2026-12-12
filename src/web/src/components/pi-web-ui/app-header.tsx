import {
  ArrowLeftIcon,
  BrainIcon,
  ChevronsUpDownIcon,
  CommandIcon,
  FolderTreeIcon,
  GitCompareIcon,
  PanelRightIcon,
  SettingsIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { THINKING_LEVELS } from "../../core/constants";
import { useStrings } from "../../core/i18n";
import type { ConnectionState, GitStatusResult } from "../../core/types";
import { ConnectionDot } from "./connection-dot";

type AppHeaderProps = {
  gitStatus: GitStatusResult | null;
  gitLoading: boolean;
  rightPanelOpen: boolean;
  onOpenGitDiff: () => void;
  onOpenFiles: () => void;
  onOpenSettings: () => void;
  onToggleRightPanel: () => void;
  title: string;
  connection: ConnectionState;
  modelLabel: string;
  thinkingLevel: string;
  isViewingOtherSession: boolean;
  /** Should suggest compaction (80% or higher usage). */
  shouldSuggestCompaction: boolean;
  onReturnToLive: () => void;
  onOpenModelPicker: () => void;
  onSetThinking: (level: string) => void;
  onCompactContext: () => void;
  onOpenCommandPalette: () => void;
};

export function AppHeader({
  gitStatus,
  gitLoading,
  rightPanelOpen,
  onOpenGitDiff,
  onOpenFiles,
  onOpenSettings,
  onToggleRightPanel,
  title,
  connection,
  modelLabel,
  thinkingLevel,
  isViewingOtherSession,
  shouldSuggestCompaction,
  onReturnToLive,
  onOpenModelPicker,
  onSetThinking,
  onCompactContext,
  onOpenCommandPalette,
}: AppHeaderProps) {
  const t = useStrings();
  return (
    <header className="flex min-h-14 flex-wrap shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
      <div className="flex min-w-0 w-full items-center gap-2.5 sm:w-auto sm:flex-1">
        <img alt="Pi Web UI" className="size-9 shrink-0" height={36} src="/logo.svg" width={36} />
        <div className="min-w-0">
          <div className="truncate font-medium text-sm">{title}</div>
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <ConnectionDot state={connection} />
            <span>{connection}</span>
            <span>/</span>
            <span className="truncate">{modelLabel}</span>
          </div>
        </div>
      </div>

      {isViewingOtherSession && (
        <Button onClick={onReturnToLive} size="sm" type="button" variant="ghost">
          <ArrowLeftIcon className="size-4" />
          {t.header.backToLive}
        </Button>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <Button aria-label={t.header.chooseModel} onClick={onOpenModelPicker} size="sm" type="button" variant="outline">
          <ChevronsUpDownIcon className="size-4" />
          <span className="hidden sm:inline">{modelLabel}</span>
        </Button>
        <Select onValueChange={onSetThinking} value={thinkingLevel}>
          <SelectTrigger aria-label={t.header.thinkingLevel} size="sm">
            <BrainIcon className="size-4" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {THINKING_LEVELS.map((level) => (
              <SelectItem key={level} value={level}>
                {level}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {shouldSuggestCompaction && (
          <Button onClick={onCompactContext} size="sm" type="button" variant="secondary">
            {t.header.compact}
          </Button>
        )}
        <Button
          aria-label={t.header.openChanges}
          title={
            gitStatus?.isRepo
              ? `${gitStatus.branch || t.header.detatchedHead}: ${gitStatus.hasChanges ? t.header.uncommittedChanges : t.header.noChanges}`
              : t.header.noGitRepo
          }
          onClick={onOpenGitDiff}
          size="sm"
          type="button"
          variant="outline"
        >
          <GitCompareIcon className="size-4" />
          <span className="hidden max-w-24 truncate md:inline">{gitStatus?.branch || "Changes"}</span>
          {gitStatus?.hasChanges && (
            <span className="text-xs">
              +{gitStatus.additions} −{gitStatus.deletions}
            </span>
          )}
          {gitLoading && <span className="sr-only">{t.common.refreshingGitStatus}</span>}
        </Button>
        <Button
          aria-label={t.header.browseFiles}
          onClick={onOpenFiles}
          size="icon-sm"
          title={t.common.files}
          type="button"
          variant="ghost"
        >
          <FolderTreeIcon className="size-4" />
        </Button>
        <Button aria-label={t.header.settings} onClick={onOpenSettings} size="icon-sm" type="button" variant="ghost">
          <SettingsIcon className="size-4" />
        </Button>
        <Button
          aria-label={t.header.commands}
          onClick={onOpenCommandPalette}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <CommandIcon className="size-4" />
        </Button>
        <Button
          aria-label={rightPanelOpen ? t.header.hideRightPanel : t.header.showRightPanel}
          aria-expanded={rightPanelOpen}
          onClick={onToggleRightPanel}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <PanelRightIcon className="size-4" />
        </Button>
      </div>
    </header>
  );
}
