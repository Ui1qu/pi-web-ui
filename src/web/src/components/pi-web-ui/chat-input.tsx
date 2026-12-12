import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { useStrings } from "../../core/i18n";
import type { ChatSubmitStatus, ConnectionState, FileMatch, UiCommand } from "../../core/types";
import { WORKSPACE_UPLOAD_ACCEPT } from "../../core/workspace-upload";
import { ComposerMenu, type ComposerMenuItem } from "./composer-menu";
import { ComposerStats } from "./composer-stats";
import { PromptAttachmentButton, PromptAttachmentPreview } from "./prompt-attachments";
import { type TranscriptQuote, TranscriptQuotePreview } from "./transcript-quote";

type ChatInputProps = {
  connection: ConnectionState;
  quotes: TranscriptQuote[];
  onEditQuote: (id: string, comment: string) => void;
  onRemoveQuote: (id: string) => void;
  viewingHistory: boolean;
  disabled?: boolean;
  chatStatus: ChatSubmitStatus;
  value: string;
  onSubmit: (opts: { text: string; files?: unknown[] }) => Promise<void>;
  onAbort: () => void;
  onValueChange: (value: string) => void;
  /** Slash commands available in this session. */
  commands?: UiCommand[];
  /** Run a slash command (the name has no leading slash). */
  onRunCommand?: (name: string, args: string) => void | Promise<void>;
  /** Look up `@` file suggestions. */
  onSearchFiles?: (query: string) => Promise<FileMatch[]>;
};

type Trigger = { kind: "command" | "file"; query: string };

const COMMAND_TRIGGER = /^\/([^\s/]*)$/;
const FILE_TRIGGER = /(?:^|\s)@([^\s@]*)$/;

const getComposerTextarea = () => document.querySelector<HTMLTextAreaElement>('textarea[name="message"]');

function matchesCommand(command: UiCommand, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  if (command.name.toLowerCase().includes(needle)) return true;
  // Allow `/cmct` style shortcuts on the initials of dashed names.
  const initials = command.name
    .split("-")
    .map((part) => part[0] ?? "")
    .join("");
  return initials.startsWith(needle) || (command.description ?? "").toLowerCase().includes(needle);
}

function commandBadge(command: UiCommand): string | undefined {
  if (command.mode === "terminal") return "terminal";
  if (command.source && command.source !== "builtin") return command.source;
  return undefined;
}

export function ChatInput({
  connection,
  quotes,
  onEditQuote,
  onRemoveQuote,
  viewingHistory,
  disabled,
  chatStatus,
  value,
  onSubmit,
  onAbort,
  onValueChange,
  commands = [],
  onRunCommand,
  onSearchFiles,
}: ChatInputProps) {
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [files, setFiles] = useState<FileMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const searchToken = useRef(0);
  const composerRef = useRef<HTMLDivElement | null>(null);

  const syncTrigger = useCallback((text: string, caret: number) => {
    const before = text.slice(0, caret);
    const commandMatch = COMMAND_TRIGGER.exec(before);
    if (commandMatch) {
      setTrigger({ kind: "command", query: commandMatch[1] ?? "" });
      return;
    }
    const fileMatch = FILE_TRIGGER.exec(before);
    if (fileMatch) {
      setTrigger({ kind: "file", query: fileMatch[1] ?? "" });
      return;
    }
    setTrigger(null);
  }, []);

  const filteredCommands = useMemo(() => {
    if (trigger?.kind !== "command") return [];
    return commands.filter((command) => matchesCommand(command, trigger.query)).slice(0, 60);
  }, [commands, trigger]);

  const commandItems = useMemo<ComposerMenuItem[]>(
    () =>
      filteredCommands.map((command) => ({
        key: `command:${command.name}`,
        label: `/${command.name}`,
        hint: command.args,
        description: command.description,
        badge: commandBadge(command),
      })),
    [filteredCommands],
  );

  const fileItems = useMemo<ComposerMenuItem[]>(
    () =>
      files.map((file) => ({
        key: `file:${file.path}`,
        label: file.name,
        description: file.dir || ".",
      })),
    [files],
  );

  const items = trigger?.kind === "command" ? commandItems : trigger?.kind === "file" ? fileItems : [];
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the highlight whenever the trigger or query changes
  useEffect(() => {
    setActiveIndex(0);
  }, [trigger?.kind, trigger?.query]);

  // Debounced workspace file lookup for `@`.
  useEffect(() => {
    if (trigger?.kind !== "file" || !onSearchFiles) {
      setFiles([]);
      setSearching(false);
      return;
    }
    const token = searchToken.current + 1;
    searchToken.current = token;
    setSearching(true);
    const timer = setTimeout(() => {
      onSearchFiles(trigger.query)
        .then((result) => {
          if (searchToken.current === token) setFiles(result);
        })
        .catch(() => {
          if (searchToken.current === token) setFiles([]);
        })
        .finally(() => {
          if (searchToken.current === token) setSearching(false);
        });
    }, 120);
    return () => clearTimeout(timer);
  }, [trigger, onSearchFiles]);

  // Close the menu when clicking outside the composer.
  useEffect(() => {
    if (!trigger) return;
    const onPointerDown = (event: MouseEvent) => {
      const root = composerRef.current;
      if (root && event.target instanceof Node && root.contains(event.target)) return;
      setTrigger(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [trigger]);

  const focusComposer = useCallback((caret?: number) => {
    requestAnimationFrame(() => {
      const textarea = getComposerTextarea();
      if (!textarea) return;
      textarea.focus();
      const position = caret ?? textarea.value.length;
      textarea.setSelectionRange(position, position);
    });
  }, []);

  const runCommand = useCallback(
    (command: UiCommand, args = "") => {
      setTrigger(null);
      if (!onRunCommand) return;
      void onRunCommand(command.name, args);
    },
    [onRunCommand],
  );

  const selectCommand = useCallback(
    (index: number) => {
      const command = filteredCommands[index];
      if (!command) return;
      if (command.takesArgs) {
        const next = `/${command.name} `;
        onValueChange(next);
        setTrigger(null);
        focusComposer(next.length);
        return;
      }
      onValueChange("");
      runCommand(command);
    },
    [filteredCommands, focusComposer, onValueChange, runCommand],
  );

  const t = useStrings();
  const selectFile = useCallback(
    (index: number) => {
      const match = files[index];
      if (!match) return;
      const textarea = getComposerTextarea();
      const caret = textarea?.selectionStart ?? value.length;
      const tokenStart = value.slice(0, caret).lastIndexOf("@");
      if (tokenStart < 0) {
        setTrigger(null);
        return;
      }
      const next = `${value.slice(0, tokenStart)}${match.path} ${value.slice(caret)}`;
      onValueChange(next);
      setTrigger(null);
      focusComposer(tokenStart + match.path.length + 1);
    },
    [files, focusComposer, onValueChange, value],
  );

  const selectItem = useCallback(
    (index: number) => {
      if (trigger?.kind === "command") selectCommand(index);
      else if (trigger?.kind === "file") selectFile(index);
    },
    [selectCommand, selectFile, trigger?.kind],
  );

  const runSlashText = useCallback(() => {
    const match = /^\/(\S+)\s*([\s\S]*)$/.exec(value.trim());
    setTrigger(null);
    if (!match) return;
    const command = commands.find((candidate) => candidate.name === match[1]);
    onValueChange("");
    if (command) runCommand(command, match[2]?.trim() ?? "");
    else if (onRunCommand) void onRunCommand(match[1], match[2]?.trim() ?? "");
  }, [commands, onRunCommand, onValueChange, runCommand, value]);

  if (viewingHistory) {
    return (
      <footer className="shrink-0 bg-background/95 px-4 py-3">
        <div className="mx-auto w-full max-w-3xl text-center text-muted-foreground text-sm py-4">
          {t.composer.viewingHistory}
        </div>
      </footer>
    );
  }

  const busy = chatStatus === "submitted" || chatStatus === "streaming";
  const canSubmit = !disabled && connection === "connected" && !busy;
  const menuOpen = trigger !== null && items.length > 0;
  const placeholder =
    trigger?.kind === "file" && searching
      ? t.composer.searchingFiles
      : trigger === null
        ? ""
        : trigger.kind === "command"
          ? undefined
          : t.composer.placeholder;

  return (
    <footer className="shrink-0 bg-background/95 px-4 py-3">
      <div className="mx-auto w-full max-w-3xl" ref={composerRef}>
        <div className="relative">
          {trigger !== null && (
            <ComposerMenu
              activeIndex={activeIndex}
              emptyText={
                trigger.kind === "command"
                  ? t.composer.noCommandMatches(trigger.query)
                  : searching
                    ? t.composer.searching
                    : t.composer.noFilesMatch(trigger.query)
              }
              items={items}
              onHover={setActiveIndex}
              onSelect={selectItem}
              title={trigger.kind === "command" ? t.composer.slashCommands : t.composer.fileList(files.length)}
            />
          )}
          <PromptInput
            accept={WORKSPACE_UPLOAD_ACCEPT}
            className="rounded-2xl border bg-card shadow-sm"
            globalDrop={!disabled}
            multiple
            onSubmit={onSubmit}
            onSubmitCapture={(event) => {
              if (!canSubmit) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            <TranscriptQuotePreview quotes={quotes} onEdit={onEditQuote} onRemove={onRemoveQuote} />
            <PromptAttachmentPreview />
            <PromptInputBody>
              <PromptInputTextarea
                aria-label={t.composer.messagePi}
                disabled={disabled}
                className="min-h-20 resize-none"
                onChange={(event) => {
                  const textarea = event.currentTarget;
                  onValueChange(textarea.value);
                  syncTrigger(textarea.value, textarea.selectionStart ?? textarea.value.length);
                }}
                onClick={(event) => {
                  const textarea = event.currentTarget;
                  syncTrigger(textarea.value, textarea.selectionStart ?? textarea.value.length);
                }}
                onKeyDown={(event) => {
                  const openItems = itemsRef.current;
                  if (menuOpen && openItems.length > 0) {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActiveIndex((current) => (current + 1) % openItems.length);
                      return;
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActiveIndex((current) => (current - 1 + openItems.length) % openItems.length);
                      return;
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setTrigger(null);
                      return;
                    }
                    if (event.key === "Enter" || event.key === "Tab") {
                      event.preventDefault();
                      selectItem(activeIndex);
                      return;
                    }
                  }
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    if (value.trim().startsWith("/")) {
                      event.preventDefault();
                      runSlashText();
                      return;
                    }
                    if (!canSubmit) event.preventDefault();
                  }
                }}
                onKeyUp={(event) => {
                  const textarea = event.currentTarget;
                  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                    syncTrigger(textarea.value, textarea.selectionStart ?? textarea.value.length);
                  }
                }}
                placeholder={placeholder ?? ""}
                value={value}
              />
            </PromptInputBody>
            <PromptInputFooter>
              <PromptInputTools>
                <PromptAttachmentButton />
              </PromptInputTools>
              <PromptInputSubmit
                className="rounded-full"
                disabled={disabled || connection !== "connected"}
                onStop={onAbort}
                status={chatStatus}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
        <ComposerStats />
      </div>
    </footer>
  );
}
