# thinking-badge

A small Claude Code mod that shows a bright **THINKING** badge beside the spinner
while Claude is thinking. The badge goes away when Claude starts writing, runs a
tool or finishes, and the normal spinner line stays as it is.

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

The label and colors are in `hooks/register.tsx`.

## Test

```
claude plugin test .
```
