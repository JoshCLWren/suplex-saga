# Hold-switch stance eligibility (Sleeper release blocker)

Base is owner-approved Sleeper Ready candidate #819, not an additional authored motion. Original menu offered every other hold regardless of the position its existing hold actually releases into. Original direct switch charged 16 stamina, unlocked the existing hold and played the invalid next move free. Actual source tests with Ready Camel, Boston and Sleeper reproduce both faults: switch:midnight_sleeper was unlocked while Camel/Boston releases leave the receiver down; a direct invalid switch immediately reduced stamina 80→64. Before regression command: 2 failing / 8 passing tests in tests/holdReleaseTiming.test.ts.

The shared check uses the current move's typed rules.leaves (derived from authored hit defenderEnds), not a stale pose while both are held. Menu shows why a rear-standing Sleeper is locked after a down hold. Direct/stale switch checks before payment or release, and checks the one 16 stamina switch fee. Legal Camel↔Boston and Sleeper→down holds remain available; they pay only the switch fee, wait for the previous native release, then invoke the existing free next hold once. No new motion, damage, timing or ordinary move prices. A Draft remains blocked.

Independent review required. See actual combined phone fixture and tests for further proof. No deployment.
