# thinking-badge

A small Claude Code mod that shows an animated HUD line, inspired by Armored Core,
above the spinner while Claude is thinking or about to reply:

```
 ◢ THINKING ◣  COMBAT MODE EN ▰▰▰▰▰▱▱▱
```

The badge pulses red, the readout types itself in, and the energy gauge drains and
recharges. The gauge is decoration: it measures nothing. The HUD goes away when Claude
starts writing, runs a tool or finishes. It holds still in VS Code and when reduced
motion is on.

When Claude finishes, a flashing banner appears above the prompt:

```
 ◢◤◢◤◢◤   MISSION COMPLETE   ◢◤◢◤◢◤ AWAITING ORDERS
```

(`MISSION FAILED` if the turn ended in an error.) It stays until you type, send a
message or press Dismiss.

The alert is silent by default. Turn on **Alert sound** in `/config` to add a chime that
repeats every 20 seconds, up to 15 times, until you come back to the window. The chime is
Windows only and uses PowerShell's console beep; on any system the setting also sends a
notification if your terminal is set up for it.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install thinking-badge --marketplace ryanjboulding/thinking-badge
```

From a shell:

```
claude plugin install thinking-badge --marketplace ryanjboulding/thinking-badge
```

This repository is private, so installing needs GitHub access to it and a git
credential for github.com on your computer (`gh auth login`, then `gh auth setup-git`).

## Change the look

The words, colors and timing of the HUD are in `hooks/frame.ts`,
the banner is in `hooks/banner.ts`, the notes are in `hooks/chime.ts`, and how often the
chime repeats is at the top of `hooks/register.tsx`.

## Test

```
claude plugin test .
```

A fan project, not affiliated with FromSoftware or Bandai Namco.
