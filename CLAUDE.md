# CLAUDE.md - Everything Claude Code

This document provides guidance for AI assistants working with this repository.

## Project Overview

Everything Claude Code is a comprehensive collection of battle-tested Claude Code configurations from an Anthropic hackathon winner. It provides production-ready agents, skills, hooks, commands, rules, and MCP configurations evolved over 10+ months of intensive daily use.

**Core Philosophy:**
- Token optimization and context window management
- Memory persistence across sessions
- Continuous learning from sessions
- Verification loops for quality assurance
- Subagent orchestration for complex tasks

## Repository Structure

```
everything-claude-code/
|-- .claude-plugin/          # Plugin metadata and marketplace config
|   |-- plugin.json          # Component paths (agents, skills, commands, hooks)
|   |-- marketplace.json     # Self-hosted marketplace catalog
|
|-- agents/                  # Specialized subagents (12 agents)
|   |-- planner.md           # Feature implementation planning
|   |-- architect.md         # System design decisions
|   |-- code-reviewer.md     # Quality and security review
|   |-- security-reviewer.md # Vulnerability analysis
|   |-- tdd-guide.md         # Test-driven development
|   |-- build-error-resolver.md
|   |-- e2e-runner.md        # Playwright E2E testing
|   |-- refactor-cleaner.md  # Dead code cleanup
|   |-- doc-updater.md       # Documentation sync
|   |-- database-reviewer.md # Database patterns
|   |-- go-reviewer.md       # Go code review
|   |-- go-build-resolver.md # Go build error resolution
|
|-- skills/                  # Workflow definitions and domain knowledge
|   |-- coding-standards/    # Language best practices
|   |-- backend-patterns/    # API, database, caching patterns
|   |-- frontend-patterns/   # React, Next.js patterns
|   |-- tdd-workflow/        # TDD methodology
|   |-- security-review/     # Security checklist
|   |-- verification-loop/   # Continuous verification
|   |-- eval-harness/        # Evaluation harness
|   |-- iterative-retrieval/ # Context refinement for subagents
|   |-- continuous-learning/ # Pattern extraction from sessions
|   |-- continuous-learning-v2/ # Instinct-based learning
|   |-- strategic-compact/   # Manual compaction suggestions
|   |-- golang-patterns/     # Go idioms and best practices
|   |-- golang-testing/      # Go testing patterns
|   |-- postgres-patterns/   # PostgreSQL patterns
|   |-- clickhouse-io/       # ClickHouse analytics
|   |-- project-guidelines-example/
|
|-- commands/                # Slash commands (18 commands)
|   |-- tdd.md, plan.md, e2e.md, code-review.md, build-fix.md
|   |-- refactor-clean.md, learn.md, checkpoint.md, verify.md
|   |-- setup-pm.md, go-review.md, go-test.md, go-build.md
|   |-- eval.md, orchestrate.md, test-coverage.md, update-docs.md
|   |-- update-codemaps.md
|
|-- rules/                   # Always-follow guidelines (8 rules)
|   |-- security.md          # Mandatory security checks
|   |-- coding-style.md      # Immutability, file organization
|   |-- testing.md           # TDD, 80% coverage requirement
|   |-- git-workflow.md      # Commit format, PR process
|   |-- agents.md            # Subagent delegation rules
|   |-- performance.md       # Model selection, context management
|   |-- hooks.md             # Hook configuration
|   |-- patterns.md          # Code patterns
|
|-- hooks/                   # Trigger-based automations
|   |-- hooks.json           # All hook configs (PreToolUse, PostToolUse, etc.)
|
|-- scripts/                 # Cross-platform Node.js scripts
|   |-- lib/
|   |   |-- utils.js         # Cross-platform file/path utilities
|   |   |-- package-manager.js # Package manager detection
|   |-- hooks/               # Hook implementations
|   |   |-- session-start.js, session-end.js, pre-compact.js
|   |   |-- suggest-compact.js, evaluate-session.js, check-console-log.js
|   |-- setup-package-manager.js
|
|-- tests/                   # Test suite
|   |-- lib/, hooks/         # Tests for utilities and hooks
|   |-- run-all.js           # Test runner
|
|-- contexts/                # Dynamic system prompt contexts
|   |-- dev.md, review.md, research.md
|
|-- examples/                # Example configurations
|   |-- CLAUDE.md, user-CLAUDE.md, statusline.json
|
|-- mcp-configs/             # MCP server configurations
|   |-- mcp-servers.json     # GitHub, Supabase, Vercel, Railway, etc.
```

## Critical Conventions

### 1. Code Organization

- **Many small files over few large files**
- High cohesion, low coupling
- 200-400 lines typical, 800 max per file
- Organize by feature/domain, not by type

### 2. Code Style

- **No emojis** in code, comments, or documentation
- **Immutability always** - never mutate objects or arrays, use spread operator
- **No console.log** in production code
- Proper error handling with try/catch
- Input validation with Zod or similar

```javascript
// WRONG: Mutation
function updateUser(user, name) {
  user.name = name  // MUTATION!
  return user
}

// CORRECT: Immutability
function updateUser(user, name) {
  return { ...user, name }
}
```

### 3. Testing Requirements

- **TDD: Write tests first** (RED -> GREEN -> REFACTOR)
- **80% minimum coverage**
- Three test types required:
  - Unit tests for utilities
  - Integration tests for APIs
  - E2E tests for critical flows (Playwright)

### 4. Security (Mandatory)

Before ANY commit:
- No hardcoded secrets (API keys, passwords, tokens)
- All user inputs validated
- SQL injection prevention (parameterized queries)
- XSS prevention (sanitized HTML)
- CSRF protection enabled

```typescript
// NEVER: Hardcoded secrets
const apiKey = "sk-proj-xxxxx"

// ALWAYS: Environment variables
const apiKey = process.env.API_KEY
if (!apiKey) throw new Error('API_KEY not configured')
```

### 5. Git Workflow

Commit message format:
```
<type>: <description>

<optional body>
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`

## Key Components

### Agent Format

Agents use frontmatter for metadata:

```markdown
---
name: agent-name
description: What it does
tools: ["Read", "Grep", "Glob", "Bash"]
model: opus
---

Instructions for the agent...
```

### Skill Format

Skills define workflows:

```markdown
---
name: skill-name
description: When to use
---

# Skill Title
## When to Activate
## How It Works
## Examples
```

### Hook Types

The repository uses these hook types:
- **PreToolUse**: Validation before tool execution
- **PostToolUse**: Analysis after tool execution
- **SessionStart**: Load context on session init
- **SessionEnd**: Save state on session end
- **PreCompact**: Save state before compaction
- **Stop**: Run after each response

## Development Workflow

### Package Manager

Auto-detects npm, pnpm, yarn, or bun with priority:
1. Environment variable: `CLAUDE_PACKAGE_MANAGER`
2. Project config: `.claude/package-manager.json`
3. package.json: `packageManager` field
4. Lock file detection
5. Global config: `~/.claude/package-manager.json`

This repo uses **bun** as the default.

### Running Tests

```bash
# Run all tests
node tests/run-all.js

# Run individual test files
node tests/lib/utils.test.js
node tests/lib/package-manager.test.js
node tests/hooks/hooks.test.js
```

### Available Commands

| Command | Description |
|---------|-------------|
| `/tdd` | Test-driven development workflow |
| `/plan` | Create implementation plan |
| `/code-review` | Review code quality |
| `/build-fix` | Fix build errors |
| `/refactor-clean` | Dead code removal |
| `/e2e` | E2E test generation |
| `/learn` | Extract patterns mid-session |
| `/checkpoint` | Save verification state |
| `/verify` | Run verification loop |
| `/go-review` | Go code review |
| `/go-test` | Go TDD workflow |
| `/go-build` | Fix Go build errors |

### Available Agents

| Agent | Purpose |
|-------|---------|
| `planner` | Feature implementation planning |
| `architect` | System design decisions |
| `code-reviewer` | Quality and security review |
| `security-reviewer` | Vulnerability analysis |
| `tdd-guide` | Test-driven development |
| `e2e-runner` | Playwright E2E testing |
| `build-error-resolver` | Fix build errors |
| `refactor-cleaner` | Dead code cleanup |
| `doc-updater` | Documentation sync |
| `database-reviewer` | Database patterns |
| `go-reviewer` | Go code review |
| `go-build-resolver` | Go build error resolution |

## Important Notes for AI Assistants

### Context Window Management

**Critical:** Don't enable all MCPs at once. Context window can shrink from 200k to 70k with too many tools.

Guidelines:
- Have 20-30 MCPs configured
- Keep under 10 enabled per project
- Under 80 tools active
- Use `disabledMcpServers` in project config

### Plugin Installation

```bash
# Add as marketplace
/plugin marketplace add affaan-m/everything-claude-code

# Install the plugin
/plugin install everything-claude-code@everything-claude-code
```

### File Modification Guidelines

When editing files in this repository:
1. **Agents**: Maintain frontmatter format with name, description, tools, model
2. **Skills**: Include SKILL.md with frontmatter and structured sections
3. **Commands**: Use markdown with clear instructions
4. **Rules**: Keep concise and actionable
5. **Hooks**: Use JSON format in hooks.json with proper matchers

### Cross-Platform Compatibility

All scripts are written in Node.js for Windows, macOS, and Linux support. When adding new scripts:
- Use `path.join()` for paths
- Use `os.homedir()` for home directory
- Avoid shell-specific syntax
- Test on multiple platforms if possible

### When Adding New Components

1. **New Agent**: Add `.md` file to `agents/`, update `plugin.json`
2. **New Skill**: Create directory in `skills/` with `SKILL.md`
3. **New Command**: Add `.md` file to `commands/`
4. **New Hook**: Update `hooks/hooks.json`
5. **New Rule**: Add `.md` file to `rules/`

## Related Documentation

- [README.md](README.md) - Full installation and usage guide
- [the-shortform-guide.md](the-shortform-guide.md) - Setup and foundations (start here)
- [the-longform-guide.md](the-longform-guide.md) - Advanced topics
- [CONTRIBUTING.md](CONTRIBUTING.md) - Contribution guidelines

## License

MIT - Use freely, modify as needed, contribute back if you can.
