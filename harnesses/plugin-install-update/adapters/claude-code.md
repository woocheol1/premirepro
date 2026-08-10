# Adapter: Claude Code

Read `manifest.md` and `workflow.md`, then map phases to available role-based
execution only when useful. Keep one owner for the component contract and one
owner for final integration to prevent setup/update drift.

The core harness must remain usable without dynamic workflows. Store tool-
specific commands here, and do not rewrite global commands, agents, skills, or
project rules during normal execution.
