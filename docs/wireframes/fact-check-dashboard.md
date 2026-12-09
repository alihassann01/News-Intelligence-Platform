# Fact-Check Dashboard Page Wireframe

```
+------------------------------------------------------------------+
|  [News Intelligence Platform]  Home | Stories | Fact Check | Login |
+------------------------------------------------------------------+
|                                                                  |
|  FACT-CHECK DASHBOARD                                            |
|  ═══════════════════                                             |
|                                                                  |
|  [Search claims: ____________]  [Status: All ▼]  [+ New Claim]  |
|                                                                  |
|  +------------------------------------------------------------+  |
|  | 🔍 CLAIM                                                    |  |
|  |                                                            |  |
|  | "Specific claim statement that needs fact-checking..."     |  |
|  |                                                            |  |
|  | STATUS: Under Review                                       |  |
|  | VERDICT: ⏳ Pending                                        |  |
|  |                                                            |  |
|  | 👥 3 fact-checkers  |  📎 5 sources  |  🗓 2 hours ago     |  |
|  |                                                            |  |
|  | [View Details]  [Add Evidence]                             |  |
|  +------------------------------------------------------------+  |
|                                                                  |
|  +------------------------------------------------------------+  |
|  | 🔍 CLAIM                                                    |  |
|  |                                                            |  |
|  | "Another claim requiring verification..."                  |  |
|  |                                                            |  |
|  | STATUS: Completed                                          |  |
|  | VERDICT: ✓ TRUE                                            |  |
|  |                                                            |  |
|  | 👥 7 fact-checkers  |  📎 12 sources  |  🗓 1 day ago      |  |
|  |                                                            |  |
|  | [View Details]  [See Evidence]                             |  |
|  +------------------------------------------------------------+  |
|                                                                  |
|  +------------------------------------------------------------+  |
|  | 🔍 CLAIM                                                    |  |
|  |                                                            |  |
|  | "Third claim example text..."                              |  |
|  |                                                            |  |
|  | STATUS: Completed                                          |  |
|  | VERDICT: ✗ FALSE                                           |  |
|  |                                                            |  |
|  | 👥 5 fact-checkers  |  📎 8 sources  |  🗓 3 days ago      |  |
|  |                                                            |  |
|  | [View Details]  [See Evidence]                             |  |
|  +------------------------------------------------------------+  |
|                                                                  |
+------------------------------------------------------------------+
```

## Components
- **Navigation**: Persistent top navigation bar
- **Page Header**: "Fact-Check Dashboard" title
- **Action Bar**: Search input, status filter, "New Claim" button
- **Claim Cards**: List of fact-check claims with:
  - Claim statement text
  - Status indicator (Under Review, Completed, etc.)
  - Verdict badge (Pending, True, False, Misleading)
  - Metadata: fact-checker count, source count, timestamp
  - Action buttons: View Details, Add/See Evidence
- **Verdict Color Coding**:
  - TRUE: Green
  - FALSE: Red
  - MISLEADING: Yellow/Orange
  - PENDING: Gray

## Layout
- Container: Centered with max-width
- Claim cards: Full-width stacked vertically
- Clear visual hierarchy with status and verdict prominent
