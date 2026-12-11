# Slash commands and `@` files in the browser

Upstream `@kkkiio/pi-web-ui` sends whatever you type in the browser composer straight
to the model: `/compact` becomes literal chat text and `@path` has no file
completion. This fork adds a composer-level command layer so the browser behaves
like the TUI.

## What works in the browser

Type `/` at the start of the composer to open the command list (filter by typing,
`↑`/`↓` to move, `Enter`/`Tab` to insert, `Esc` to dismiss). Type `@` anywhere
after whitespace to search workspace files.

Commands fall into three groups:

| Mode       | Behaviour                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `native`   | The mirror server runs it directly against the Pi session.                                          |
| `dispatch` | The text is sent back through Pi as a real slash command (extension commands, templates, skills).    |
| `terminal` | Interactive TUI flow; the browser shows a hint instead of pretending it worked.                      |

### Native commands

`/compact`, `/session`, `/copy`, `/model [provider/model]`, `/thinking [level]`,
`/scoped-models`, `/settings`, `/new`, `/resume`, `/name [name]`, `/clone`,
`/export [path]`, `/reload`, `/mcp`, `/changelog`, `/hotkeys`.

- `/model` without arguments opens the model picker; `/settings` opens the settings panel.
- `/resume` without arguments opens a session picker; with a path it switches directly.
- `/copy` writes the last assistant message to the clipboard.
- `/reload` restarts the extension and the web UI reconnects on its own
  (`webui-active.json` in the agent dir records the activation). Inline message
  editing still needs a fresh `/webui` command context.

### Dispatched commands

Everything `pi.getCommands()` reports — extension commands, prompt templates, and
skills (`/skill:name`) — runs through
`pi.sendUserMessage(text, { expandPromptTemplates: true })`, so argument handling and
completions behave exactly like the TUI.

### Terminal-only commands

`/tree`, `/fork`, `/login`, `/logout`, `/llama`, `/import`, `/share`, `/bug`,
`/trust`, `/quit`, `/webui`, `/webui-stop`. They need dialogs, OAuth, or uploads the
browser cannot drive. The composer shows a short explanation instead of sending the
text to the model.

### Internal bridge

Session control (`newSession`, `fork`, `switchSession`, `reload`) is only exposed on
`ExtensionCommandContext`. The extension registers `webui-cmd` and dispatches it
through `pi.sendUserMessage(..., { expandPromptTemplates: true })` to obtain a real
command context. The command is hidden from the composer list.

## WebSocket methods added by the fork

| Method         | Params             | Purpose                                                            |
| -------------- | ------------------ | ------------------------------------------------------------------ |
| `get_commands` | —                  | Built-in catalog merged with extension commands/templates/skills.   |
| `run_command`  | `{ name, args }`   | Run one slash command; returns `{ handled, message, action, ... }`. |
| `search_files` | `{ query, limit }` | Workspace file suggestions for `@` (git file list, cached 30 s).    |

## Limits

- No argument autocomplete (files, models, and levels) yet — pass the argument and let
  the server validate it.
- `!` bash shortcuts are not implemented.
- Session replacement (`/new`, `/clone`, `/resume`) tears the extension down: the
  browser tab disconnects until `/webui` runs again in the terminal, matching the
  upstream activation policy (ADR 0013).
