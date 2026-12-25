# mission-complete

A Claude Code mod that turns your terminal into a cockpit, inspired by Armored Core. It
plays a start-up sequence, shows what Claude is doing and how much context is left, and
makes sure you notice when Claude needs you or is done.

![The start-up: a reticle locks on while the session is checked off, MISSION START comes up, and the screen switches off](docs/startup.svg)

## What it does

**When a session opens** in the terminal, a start-up sequence fills the window above the
prompt. A targeting reticle closes in while your version, model, plan and folder are checked
off, then locks on. `MISSION START` comes up, and the screen switches off like an old
television, leaving Claude Code's usual logo in its usual place.

It takes about seven seconds. Start typing to skip it. It does not play when you resume a
conversation, in a window under 60 columns by 24 rows, or with reduced motion on.

![The HUD while Claude thinks and works, the mission complete banner, and the status bar](docs/hud.svg)

**While Claude is working**, a HUD line appears above the spinner.

- The badge pulses red and says `THINKING` while Claude is thinking or about to reply.
- It pulses blue and says `ENGAGING` while Claude is writing or running tools.
- The readout types itself in, such as `MAIN SYSTEM` or `ORDERS SENT`.
- The `EN` gauge is the context window Claude has left. It drains as the conversation
  grows, turns red at a quarter left, and refills after `/compact` or `/clear`. Claude Code
  may compact on its own before the gauge is empty.

In the terminal, Claude Code's own line below it says `PROCESSING` or `EXECUTING` to
match, and keeps its time and token count. The HUD shows whenever Claude Code shows its
spinner, and goes away with it.

**Under the prompt**, one still line shows the context left, the model and the folder, in
the terminal. The context turns red at a quarter left. It updates as Claude starts and
finishes, shows `--` until the first reply has been measured, and steps aside if you have
a status line of your own.

**When Claude is waiting for you**, an `AWAITING ORDERS` banner appears. It says
`PERMISSION NEEDED` at a permission prompt and `ANSWER NEEDED` at a question, and goes away
once you respond. It makes no sound, whatever the settings. At a permission prompt in the
terminal it does not flash, and in fullscreen Claude Code may have no room to show it.

**When Claude finishes**, a flashing `MISSION COMPLETE` banner appears above the prompt,
or `MISSION FAILED` if the turn ended without an answer, such as on an error. It stays
until you type, send a message or press **Dismiss**. It does not appear when you
interrupt Claude yourself, or when only a subagent finishes.

Beside it is a short report, such as `RANK S · 4m 12s · 3 FILES · EN 62%`: the sortie rank,
how long the turn took, time spent waiting for you included, how many files changed, and the
context left. The count covers files changed with Claude's editing tools, not by commands it
ran. A window too narrow for the whole report shows less of it.

The rank says how smoothly the turn went, by the share of Claude's steps that failed:

| Rank | Failed steps |
| --- | --- |
| S | None, in five steps or more |
| A | None in a shorter turn, or up to 10% |
| B | Up to 25% |
| C | Up to 50% |
| D | More |

It does not judge the work itself. A step that was meant to fail, such as a test run before
the fix, counts too, and subagents' own steps do not. There is no rank for a turn without
steps, one that failed, or one compacted on the way.

**When a quarter of the context is left**, a flashing red `ENERGY LOW` banner suggests
`/compact`, in the middle of a turn too. It shows once, until you type or press **Dismiss**,
and again only after the context has been freed. When Claude finishes, it becomes part of the
report. It makes no sound, whatever the settings.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install mission-complete --marketplace RyBolo/mission-complete
```

Or from a shell:

```
claude plugin install mission-complete --marketplace RyBolo/mission-complete
```

In the desktop app, click **+** next to the prompt box, then **Plugins**, then
**Add marketplace** with `RyBolo/mission-complete`, then **Add plugin**.

Sessions that were already open need a restart to pick it up.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Alert sound | Off | Plays a chime when Claude finishes and sends a notification through your terminal, if it is set up for that |

Change it in `/config`, or with `/plugin configure mission-complete@mission-complete`.

If you are away from the window, the chime repeats every 20 seconds, up to 15 times,
until you come back or interact. If your terminal does not report window focus, it
repeats until you interact. The chime plays on Windows only.

## Where it works

| | Start-up and status bar | HUD and banner | Chime |
| --- | --- | --- | --- |
| Terminal | Yes | Animated | Windows only |
| Desktop app | No | Animated | Windows only |
| VS Code | No | Still | Windows only |

With reduced motion turned on, the start-up is skipped and nothing animates.
It has been used in a terminal on Windows; the other surfaces are covered by the automated
tests only. Built with Claude Code 2.1.358.

## What it can access

Claude Code may warn on install that the mod's hooks could approve or rewrite tool calls.
This mod has one tool hook, on Claude's file editing tools. It looks at the result to count
the files changed, and never approves, blocks or rewrites a call. The mod:

- watches for turns starting and ending, window focus, and edits to the prompt box, only
  to know when to show or clear the banner and when to end the start-up. It does
  not read, store or send what you type;
- reads the version, model, plan and folder that the logo shows, and whether the
  conversation has begun, for the start-up;
- watches for Claude waiting on you, to show the `AWAITING ORDERS` banner. It does not read
  what is asked;
- keeps the paths of the files changed this turn in memory, only to count them;
- reads how full the context window is, for the gauge, the status bar, the
  report and the low energy warning, and the model and folder for the status bar;
- reads the turn's steps when it ends, only to count them and how many failed, for the rank;
- makes no network requests;
- runs one program, `powershell.exe`, to beep, and only when **Alert sound** is on.

## Update or remove

```
claude plugin marketplace update mission-complete
claude plugin update mission-complete@mission-complete
```

```
claude plugin disable mission-complete@mission-complete
claude plugin uninstall mission-complete@mission-complete
```

## Make it yours

| To change | Edit |
| --- | --- |
| HUD words, colors and speed | `hooks/frame.ts` |
| Words on the line below the HUD | `hooks/frame.ts` |
| Start-up words, colors and timing | `hooks/boot.ts` |
| Status bar words and colors | `hooks/status.ts` |
| Banner words, colors and flash rate | `hooks/banner.ts` |
| Report and low energy wording | `hooks/report.ts` |
| What earns each rank | `hooks/rank.ts` |
| Chime notes and notification text | `hooks/chime.ts` |
| How often the chime repeats, and when the banner shows | `hooks/register.tsx` |

Clone the repository, then try your copy in a session of its own:

```
claude --plugin-dir ./mission-complete
```

Check it before you share it:

```
claude plugin validate ./mission-complete
claude plugin test ./mission-complete
```

## Troubleshooting

- **No start-up:** it plays only in a new terminal session, in a window of at least 60
  columns by 24 rows, with reduced motion off.
- **No status bar:** it shows in the terminal only, and not if you have a status line set.
- **No HUD:** it shows only while the spinner does, so a quick answer may flash past. Check
  that `claude plugin list` shows the mod as enabled.
- **No sound:** sound is off by default, and plays on Windows only.
- **Everything appears twice:** the mod is loaded twice, usually an installed copy plus a
  `--plugin-dir` one. Turn one of them off.

## Credits

A fan project. Not affiliated with or endorsed by FromSoftware or Bandai Namco.
Armored Core is a trademark of its respective owner.

## License

[MIT](LICENSE)
