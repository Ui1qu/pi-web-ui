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
`/scoped-models`, `/settings`, `/name [name]`, `/export [path]`, `/mcp`,
`/changelog`, `/hotkeys`.

- `/model` without arguments opens the model picker; `/settings` opens the settings panel.
- `/copy` writes the last assistant message to the clipboard.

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

Session replacement is deliberate: `/new`, `/clone`, `/resume`, `/reload` are also
terminal-only. Any of them tears the extension down, and the tab would stay
disconnected until `/webui` runs again in the terminal. The server refuses them with
`code: "terminal-only"`, and the browser renders the hint in the active language. The
session picker therefore stays dormant until switching returns to the browser.

## WebSocket methods added by the fork

| Method         | Params             | Purpose                                                            |
| -------------- | ------------------ | ------------------------------------------------------------------ |
| `get_commands` | —                  | Built-in catalog merged with extension commands/templates/skills.   |
| `run_command`  | `{ name, args }`   | Run one slash command; returns `{ handled, message, action, code, ... }`. |
| `search_files` | `{ query, limit }` | Workspace file suggestions for `@` (git file list, cached 30 s).    |

## Limits

- No argument autocomplete (files, models, and levels) yet — pass the argument and let
  the server validate it.
- `!` bash shortcuts are not implemented.
- Session replacement (`/new`, `/clone`, `/resume`, `/reload`) is refused in the
  browser; run it in the terminal and reconnect with `/webui` (ADR 0013).
