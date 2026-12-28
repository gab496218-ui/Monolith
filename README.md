# MONOLITH

A Windows app for running several Claude Code and Codex agents side by side, on as many accounts as you have.

![Four agents in one window](docs/grid.png)

Free and open source, by HEXOR_8. MONOLITH is unofficial and isn't connected to Anthropic or OpenAI. You need your own Claude or ChatGPT plan; the app doesn't include any usage.

## Install

1. Install [Claude Code](https://code.claude.com/docs/en/setup), [Codex](https://developers.openai.com/codex/cli), or both.
2. Download `MONOLITH-Setup-1.1.0.exe` from [Releases](https://github.com/hexor8/monolith/releases) and run it.
3. MONOLITH opens on a setup screen. Press **Sign in** next to the tool you use and follow the steps in your browser. If you're already signed in to that tool, press **Open MONOLITH**.

The installer isn't code-signed, so Windows SmartScreen may warn you. Choose **More info → Run anyway** if you trust the download. The release page lists its SHA-256 so you can check the file first.

![Setup screen](docs/setup.png)

## More than one account

Press **+ Add account** on the setup screen, or later in **Settings → Accounts**. Give the account a name if you like, such as `Work`, then sign in. There's no limit on how many you add for either tool.

**Use for new** picks the account new agents start on. To move one agent, open its pane menu and choose **Switch account…**. MONOLITH never switches accounts by itself.

Claude continues the same conversation on the other account. Codex keeps chats per account, so it starts a new conversation and the old one stays where it was.

When you add an account you can share settings and skills with your main one. For Claude this includes chat history. Logins are never shared.

Each extra account is a folder in your home folder: `.claude-NAME` or `.codex-NAME`. To remove one, close its agents and delete that folder in File Explorer.

## What it does

- Drag an agent or a group to reorder the list. Right-click for **Move up** and **Move down**.
- Press the clock above the agents to see recent and recently closed chats. Press it again to go back.
- Turn on **Settings → Look → Claude colours** for a Claude-style chat and terminal. Your own colours stay saved.
- Up to four equal panes at once, or split them however you like. Save a layout and open it again later.
- Shows which Claude agents are working, finished or waiting for your approval.
- Claude panes can switch between the terminal and an easier-to-read chat view.
- Paste or drop images into Claude's message box.
- Shows each Claude account's 5-hour and weekly usage, plus CPU and memory.
- Your panes come back after a restart. You choose when to resume each chat.
- Change the colours, font, size, background picture or video, and transparency in Settings.
- Can open when Windows starts. This is off until you turn it on.

| Keys | Action |
| --- | --- |
| Ctrl+T | New agent |
| Ctrl+K | Commands |
| Ctrl+Shift+J | Chat or Terminal |
| Ctrl+, | Settings |
| Ctrl+B | Sidebar |
| Ctrl+Alt+arrows | Move between panes |
| Ctrl+Shift+M | Maximize a pane |
| Ctrl+Shift+F | Find |
| Shift+drag | Select text while Claude has the mouse |

## Permissions

Claude and Codex ask before they run things, as usual. Two switches in **Settings → Behaviour** turn that off: **Codex Full Access** and **Skip permission prompts**. Both are off by default. With them on, an agent can run any command and change any file without asking you. You are responsible for what your agents do.

## Your data

- Sign-in happens inside the official Claude and Codex tools. MONOLITH never asks for a password.
- To show usage, MONOLITH reads the login Claude Code saved on your PC and sends it to `api.anthropic.com`, nowhere else. That usage address isn't documented, so the bars may stop working one day.
- MONOLITH has no analytics and no server of its own. Claude and Codex contact their own services.
- Chats stay where Claude and Codex save them. MONOLITH's settings and layouts are in `%APPDATA%\MONOLITH`. Uninstalling leaves that folder in place; delete it to start fresh.
- Agent status arrives through a local address (`127.0.0.1`) protected by a random key.

## If something goes wrong

**"Not installed on this PC", but it is.** Press **Check again**. If that doesn't help, close MONOLITH and open it again.

**Codex says Connected, never Finished.** Codex doesn't report its turns to MONOLITH, so Connected only means it's running.

**Usage says Rate limited.** The bars update again after a while. Your agents aren't affected.

Found a bug? [Open an issue](https://github.com/hexor8/monolith/issues). Leave out logins and private chats. For a security problem, use **Report a vulnerability** on the repository's Security tab.

## Build it yourself

You need Windows and Node.js 22 or newer.

```
npm ci
npm run sandbox   # try it with fake agents and a throwaway home folder
npm run check     # tests
npm run dist      # builds the installer into dist/
npm start         # runs it with your real accounts
```

It's Electron, xterm.js and node-pty with plain JavaScript and no build step. Only Windows has been tested.

## Licence

[MIT](LICENSE)
