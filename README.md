# MONOLITH

A Windows app for running several Claude Code and Codex agents side by side, on as many accounts as you have.

![Four agents in one window](docs/grid.png)

Free and open source, by HEXOR_8. MONOLITH is unofficial and isn't connected to Anthropic or OpenAI. You need your own Claude or ChatGPT plan; the app doesn't include any usage.

## Install

1. Install [Claude Code](https://code.claude.com/docs/en/setup), [Codex](https://developers.openai.com/codex/cli), or both.
2. Download the Windows installer from [Releases](https://github.com/hexor8/monolith/releases) and run it.
3. MONOLITH opens on a setup screen. Press **Sign in** next to the tool you use and follow the steps in your browser. If you're already signed in to that tool, press **Open MONOLITH**.

The installer isn't code-signed, so Windows SmartScreen may warn you. Choose **More info → Run anyway** if you trust the download. The release page lists its SHA-256 so you can check the file first.

![Setup screen](docs/setup.png)

## More than one account

Press **+ Add account** on the setup screen, or later in **Settings → Accounts**. Give the account a name if you like, such as `Work`, then sign in. There's no limit on how many you add for either tool.

**Use for new** picks the account new agents start on. To move one agent, open its pane menu and choose **Switch account…**. All account changes are manual.

Claude continues the same conversation on the other account. Codex keeps chats per account, so it starts a new conversation and the old one stays where it was.

When you add an account you can share settings and skills with your main one. For Claude this includes chat history. Logins are never shared.

Each extra account is a folder in your home folder: `.claude-NAME` or `.codex-NAME`. To remove one, close its agents and delete that folder in File Explorer.

## Let one Claude run the others

You can make one Claude pane the boss. You talk to it, and it opens other agents, gives them your orders and tells you when they finish.

1. Right-click an idle Claude card and choose **Set as boss**. Its pane restarts, so send or save any draft first.
2. Talk the job through. The boss can read and search files, but it can't edit them, run commands or start hidden subagents.
3. Give an order, such as “Start a Claude worker named Builder in this folder and give it the plan” or “Tell agent 2 to run the tests”. A new worker opens in its own pane, on your default account.
4. Ask for an agent's exact last reply or what is on its screen. On a card, **Show beside boss** puts the two panes side by side, and **Stop turn** interrupts that agent without closing it.

Workers can also message each other, for example “Have Builder ask Tester to check it”. A message arrives when the other agent is idle, and the boss tells you how the conversation ended. Each order you give the boss allows 20 messages, so agents can't talk forever.

If you have a `deepseek` account, the boss can open DeepSeek workers too when you ask for one. DeepSeek charges per use.

When a worker finishes, hits a problem or needs a permission, the boss tells you once. It waits if you're typing, and may report several workers together. Answer permission questions in the worker's own pane. You can still type to any agent yourself; the boss doesn't report on those turns.

If a new worker opens in a folder Claude doesn't trust yet, it stops at Claude's trust question and your task isn't sent. Answer the question in that pane, then tell the boss to send the task again.

Right-click the boss to pause, resume or remove it. Pausing doesn't stop agents that are already working. After a restart the boss comes back, but orders and results that were still waiting are dropped, not sent again.

Before you use it:

- Workers keep their own permissions. If you turned permission prompts off, that applies to the workers a boss starts too.
- The boss can read every open Claude and Codex agent and send their text to Anthropic as part of its chat. Use it only when all the open projects may be shared that way.
- A message from another agent is a new turn for the agent that gets it, with that agent's own permissions. A worker that read something harmful could pass it on.
- The boss is told to act only on your orders. That is an instruction to a model, not a lock.
- It never changes accounts. If a worker hits a usage limit, you choose what to do.

## Claude terminal colours

Open **Settings → Look → Claude terminal colours**.

- **Claude default** leaves the colours to Claude. This is what you get after updating, too.
- **MONOLITH 1.1** brings back the look of version 1.1: your accent colour, with your own messages highlighted.
- **Custom palette** lets you pick the 16 terminal colours, the text and the cursor. **Reset palette** resets only these.

Open terminals change right away, but Claude picks its theme when it starts, so open a new Claude pane to see the full change. Your custom colours stay saved when you switch. Text that Claude draws in an exact colour keeps that colour, and Codex and Chat aren't affected.

## What it does

- Drag a card or group heading to reorder it. Drag within a group to change pane positions. Right-click for keyboard-friendly moves.
- Click the clock for recent and recently closed chats. Click again to return.
- Up to four equal panes at once, or split them however you like. Save a layout and open it again later.
- Shows which Claude agents are working, finished or waiting for your approval.
- Claude panes can switch between the terminal and an easier-to-read chat view.
- Paste or drop images into Claude's message box.
- Shows each Claude account's 5-hour and weekly usage, plus CPU and memory.
- Your panes come back after a restart. An unpaused boss resumes automatically.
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

**Codex says Connected, never Finished.** Connected means Codex is running. MONOLITH can tell when Codex finishes a turn only if Node.js is installed in its usual place, `C:\Program Files\nodejs`. The card then shows **Finished · New** until you open that pane. Without it, MONOLITH judges from the screen, only for orders the boss sent, and marks the result **Finished (estimated)**. For the panes it opens, MONOLITH uses Codex's `notify` setting, so a `notify` program of your own won't run there. Your Codex settings file isn't changed.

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
