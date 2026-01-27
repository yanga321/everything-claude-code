# IRS (Iterative Retrieval System) - Project Workflow

When working on any project task, ALWAYS use the IRS pattern to gather context before making changes.

## When to Use IRS

Use IRS for ANY project work including:
- Bug fixes
- New features
- Refactoring
- Code reviews
- Understanding unfamiliar code
- Finding dependencies and related files

## IRS Workflow

### Phase 1: DISPATCH
Start with a broad search based on the task:
```
Patterns: ["**/*.ts", "**/*.js", "src/**/*"]
Keywords: [extracted from task description]
Excludes: ["node_modules/**", "dist/**", ".git/**"]
```

### Phase 2: EVALUATE
Score each file found (0-1 scale):
- **0.8-1.0**: Directly implements target functionality
- **0.5-0.7**: Contains related patterns/types
- **0.2-0.4**: Tangentially related
- **0.0-0.2**: Not relevant, exclude

### Phase 3: REFINE
Based on evaluation:
- Add keywords discovered in high-relevance files
- Exclude low-relevance files
- Add patterns for missing context (imports, types, interfaces)

### Phase 4: LOOP
Repeat until:
- 3+ files with relevance >= 0.7, OR
- Max 3 cycles reached

## Example

**Task**: "Fix the authentication token expiry bug"

```
Cycle 1:
  DISPATCH: Search "token", "auth", "expiry"
  EVALUATE: auth.ts (0.9), tokens.ts (0.8), user.ts (0.3)
  REFINE: Add "refresh", "jwt"; exclude user.ts

Cycle 2:
  DISPATCH: Search refined terms
  EVALUATE: session-manager.ts (0.95), jwt-utils.ts (0.85)

Result: auth.ts, tokens.ts, session-manager.ts, jwt-utils.ts
```

## Using the IRS Server

If the IRS MCP server is running, use these tools:
- `irs_retrieve` - Full automated cycle (recommended)
- `irs_dispatch` - Manual phase 1
- `irs_evaluate` - Manual phase 2
- `irs_refine` - Manual phase 3

Start the server:
```bash
node skills/iterative-retrieval/server.js
```

## Key Principles

1. **Start broad, narrow progressively** - Don't over-specify initial queries
2. **Learn codebase terminology** - First cycle reveals naming conventions
3. **Track what's missing** - Explicit gap identification drives refinement
4. **Stop at "good enough"** - 3 high-relevance files beats 10 mediocre ones
5. **Never code blind** - Always gather context before making changes
