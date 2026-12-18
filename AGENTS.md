# Agent guide

This is an unofficial Maharashtra civic CAP relay. It republishes public feeds. It is not a government site and it does not originate cell broadcast, Wireless Emergency Alerts, or IPAWS. In immediate danger, tell people to call 112. An empty feed is not an all-clear.

Exactly 36 Maharashtra districts. Do not attach Goa. Optional Jev, situational, and CPCB layers stay off by default.

## Pull requests

Grok Bot and Cursor use the same contract: [`.cursor/skills/pr-setup/SKILL.md`](.cursor/skills/pr-setup/SKILL.md).

- Grok Bot gathers context and writes the prompt. It does not edit the product patch.
- A Cursor cloud agent applies that prompt and opens a ready pull request with `gh`.
- Bugbot reviews with [`.cursor/BUGBOT.md`](.cursor/BUGBOT.md).
- Do not babysit when the pull request opens. Do not merge unless the user asked to ship, land, or merge.

Human map, including the Grok Bot rule to paste into Settings: [docs/pr-setup.md](docs/pr-setup.md).

## Repository documentation

See [REPOSITORY_GUIDE.md](REPOSITORY_GUIDE.md) for the documentation map and shared maintenance rules. Keep the project-specific instructions above in force.

## Review guidelines

- Check alert sources, timestamps, district names and consistency across Marathi and English.
- Compare the change with the base branch and the project's documented behavior. Prioritize regressions, incorrect results, data loss, and changes that break existing callers.
- For each finding, cite the affected file and line, describe the input or condition that triggers it, and explain the impact. Suggest a focused fix or regression test. Skip style preferences and unrelated pre-existing issues.
- Check the changed behavior with a relevant test or example, including a failure case when applicable. State what you ran and what remains unverified.
- Apply the security review guidelines in [SECURITY.md](SECURITY.md). Keep sensitive details out of public review comments.
