# pi-share: Lightweight, Low-Cost Pi Configuration

[简体中文](README.md) | **English**

A daily-driver configuration for **Pi 1.10.0** (every setting below also works on 1.6.1+) combining a curated extension stack, subagent governance, observational memory, global working rules, and an optional multi-session runtime (Orca). Contains no private endpoints or secrets — **ready to deploy, with the design trade-offs documented alongside every setting**.

![pi-share architecture: three-tier model routing and 500k context window cap](docs/assets/architecture-en.svg)

Three core goals drive this setup:
1. **Low-noise terminal view**: collapse tool calls and reasoning blocks by default so the scrollback stays focused on conversation and results.
2. **Three-tier budget routing**: reserve flagship models for the main session while pinning observational memory, subagents, and web summaries to a low-cost Flash model.
3. **Long-session accuracy**: cap the declared context window at 500k with ratio-based compaction (`0.4`) so sessions stay inside a high-attention 0–200k working zone instead of degrading in the middle.

![Pi fullscreen TUI with two-tier models and 500k context window footer](docs/assets/tui-overview.png)

> 🧭 **Contents**: [1. Quick start](#1-quick-start) · [2. Core mechanisms](#2-core-mechanisms) · [3. `settings.json` breakdown](#3-settingsjson-breakdown) · [4. Subagent governance](#4-subagent-governance) · [5. Global rules](#5-global-rules) · [6. Optional add-ons](#6-optional-add-ons) · [Repository layout](#repository-layout)
>
> The extension stack, subagents, memory scheduling, and budget rules are **general and reusable**. A few machine-specific author preferences are isolated in [Post-install checklist](#post-install-checklist) so you can trim them cleanly.

---

## 1. Quick start

<details>
<summary>💡 <strong>Let an agent install it for you</strong> — click to copy a one-shot setup prompt (for pi / OpenCode / Claude Code)</summary>

```text
Read https://github.com/Echokovo/pi-share/blob/main/README.en.md and follow Step 1 and Step 2 under "1. Quick start" to install the extensions and place the config files.

Requirements:
1. Verify prerequisites first: `pi --version` >= 1.10.0, `git`, and `npm` available. If `~/.pi/agent` already has config files, back them up and show a diff before overwriting.
2. Install only the 13 extension packages listed in Step 1. Do not add extra extensions.
3. Ask me item by item whether to keep the author's machine-specific preferences listed in the "Post-install checklist". Remove anything I do not need.
4. Pause and ask whenever API keys (`DEEPSEEK_API_KEY`, `EXA_API_KEY`), model selection, Feishu `recipient`, or any ambiguity comes up. Write keys only to my shell profile, never into the repo.
5. After setup, run the quick self-check at the end of Step 3 and report the results.
6. Do not run `git commit` or `git push`, and do not edit files outside `~/.pi/agent` and the current project.
```

</details>

### Step 1: Install extensions

With `git` and `npm` available, install the 13 packages aligned with `home/.pi/agent/settings.json`:

```bash
# Memory & prompt slimming
pi install npm:@ssk_dev/pi-docs-slim              # Trim built-in docs injection to save base context
pi install npm:pi-observational-memory            # Long-term observational memory (observe / reflect / ratio compact)

# Transcript noise reduction
pi install npm:@luan.sh/pi-collapse-transcript    # Group consecutive tool calls into expandable blocks

# Interaction, notifications & operations
pi install npm:@amaster.ai/pi-channels            # One-way outbound notifications (Feishu, webhook, etc.)
pi install git:github.com/Echokovo/pi-ask-channel-reminder  # Push reminder when ask_user_question waits too long
pi install npm:@ssk_dev/rpiv-ask-user-question-lean         # Lean structured interactive prompt tool
pi install npm:pi-invisible-continue              # Continue agentic loops with an invisible prompt
pi install git:github.com/Echokovo/pi-hide-hf     # Hide HuggingFace models whenever HF_TOKEN is present
pi install git:github.com/Echokovo/pi-ssh-tools   # Explicit remote SSH file and shell tools
pi install npm:pi-token-speed                     # Display generation speed and latency in the status bar
pi install git:github.com/Echokovo/pi-update-summary        # Summarize pending package changelogs on demand

# Subagents & web search
pi install npm:@ssk_dev/pi-subagents-lean         # Lightweight multi-agent dispatch with git worktree isolation
pi install npm:@ssk_dev/pi-web-access-lean        # Web search and page summarization tool
```

The four companion extensions maintained in this ecosystem each have dedicated docs and screenshots:

| Repository | Purpose |
|---|---|
| [pi-ssh-tools](https://github.com/Echokovo/pi-ssh-tools/blob/main/README.en.md) | Explicit `/ssh` remote toolset (`ssh_read`, `ssh_write`, `ssh_edit`, `ssh_bash`) without replacing local tools |
| [pi-ask-channel-reminder](https://github.com/Echokovo/pi-ask-channel-reminder/blob/master/README.en.md) | Push IM reminders via `pi-channels` when `ask_user_question` stays unanswered |
| [pi-update-summary](https://github.com/Echokovo/pi-update-summary/blob/main/README.en.md) | Fetch and summarize changelogs for pending Pi package updates on demand |
| [pi-hide-hf](https://github.com/Echokovo/pi-hide-hf/blob/main/README.en.md) | Hide HuggingFace models from `/model` and disable remote catalog fetches when `HF_TOKEN` is set |

### Step 2: Copy configuration files

Clone this repository and sync `home/.pi/agent/` into `~/.pi/agent/` (back up and diff first if you already have a setup):

```bash
git clone https://github.com/Echokovo/pi-share.git && cd pi-share
mkdir -p ~/.pi/agent
# Note: overwrites existing settings.json (including defaultProvider / defaultModel / enabledModels); merge selectively if upgrading
cp -r home/.pi/agent/. ~/.pi/agent/
```

> 💡 **Optional symlink**: symlink `AGENTS.md` if you want edits in the repo to take effect immediately (trade-off: moving or deleting the repo breaks the link silently):
>
> ```bash
> ln -sfn "$PWD/home/.pi/agent/AGENTS.md" ~/.pi/agent/AGENTS.md
> ```

#### Post-install checklist

Review these two groups after copying:

**1. Required functional checks**
- **`settings.json` → `pi-channels` / `pi-ask-reminder`**: replace `recipient` with your own chat ID and configure adapter credentials per `@amaster.ai/pi-channels` docs. **If you do not need notifications yet, set `pi-ask-reminder.enabled` to `false`** so placeholder routes do not error on timeout.
- **`settings.json` → `terminal.images`**: change `"kitty"` to `"auto"` if your terminal does not support the Kitty image protocol.
- **`web-search.json`**: `allowRemoteHostedProviders: true` sends target URLs to Jina's hosted reader; set it to `false` for private/intranet URLs, and remove `exaApiKey` if you do not use Exa.

**2. Author machine preferences (trim freely)**
- **`home/.pi/agent/AGENTS.md`**: `~/ws` directory conventions, local `gh`/`docker` assumptions, WSL2 Docker mirrored-network note, PaddleOCR-VL / Chrome / Playwright paths, Feishu message format, and Orca worker rules (active only when launched as a supervised Orca worker; delete the section if you do not use Orca).
- **`home/.pi/agent/settings.json`**: aesthetic and ergonomics choices (`theme`, `defaultThinkingLevel`, `tokenSpeed`).

### Step 3: Set environment variables

Background compaction and summaries default to DeepSeek Flash; Exa web search requires its own API key (add to `~/.bashrc` or `~/.zshrc`):

```bash
export DEEPSEEK_API_KEY="your-deepseek-key"
export EXA_API_KEY="your-exa-key"  # omit and remove exaApiKey from web-search.json if unused
```

Quick self-check:
1. Validate JSON syntax: `jq empty ~/.pi/agent/*.json` (exits cleanly with no output).
2. Start `pi` (or run `/reload`) and confirm all extensions load.
3. Verify the Flash model appears in `/model` (and in `enabledModels` if configured) and check the window with `/session`. To apply the 500k context cap, configure `models.json` per [§2.2](#22-context-budget-capping-declared-windows-at-500k).

### Repository layout

```text
README.md              # Chinese documentation (default)
README.en.md           # This English documentation
docs/
├── assets/            # Architecture diagrams & TUI screenshots
└── gemini.md          # Optional sidecar: Antigravity CLI (agy) configuration notes
home/                  # Mirrors ~ layout; never place .pi/ directly at repo root
├── .pi/agent/         # Maps to ~/.pi/agent/ (config only, no secrets or caches)
│   ├── settings.json  # Main config: 13 packages, tool trimming, TUI, extension options
│   ├── subagents.json # Subagent concurrency & git worktree isolation
│   ├── web-search.json # web_access routing & summary model
│   ├── AGENTS.md      # Global rules injected into every Pi session
│   ├── extensions/   # Two local extensions paired with pi-collapse-transcript
│   └── agents/        # Custom subagents (Explore / general-purpose / Plan)
└── .gemini/           # Optional sidecar for agy (~/.gemini/); safe to delete if unused
    ├── GEMINI.md      # Global agy rules
    └── config/        # config.json (swarm disabled, agy-fast enabled), agents/lean.md
```

---

## 2. Core mechanisms

### 2.1 Cheap-model routing

Keep your flagship reasoning model on the main thread, and route three high-frequency summarization/retrieval tasks to `deepseek-flash` with thinking disabled:

| Trigger | Config file & key | Bound value |
|---|---|---|
| **Subagents** (`Explore` / `general-purpose`) | Frontmatter in `~/.pi/agent/agents/*.md` | `model: deepseek/deepseek-flash`<br>`thinking: off` |
| **Web search summaries** (`web_access`) | `summaryModel` in `~/.pi/agent/web-search.json` | `"deepseek/deepseek-flash:off"` |
| **Observational memory** (observe / reflect) | `observational-memory.model` in `settings.json` | `provider: deepseek`<br>`id: deepseek-flash`<br>`thinking: off` |

> 📌 **Prerequisites**: confirm the model ID exists in `/model`, and include it in `enabledModels` if you use an allowlist.

### 2.2 Context budget: capping declared windows at 500k

Pi triggers compaction based on the client-declared `contextWindow`, not the server's hard limit. For 1M-class cloud models, declaring `contextWindow: 500000` together with `compactAfterTokensRatio: 0.4` keeps sessions inside **0–200k tokens**:

```text
Actual model capacity:  1,000,000 tokens
Declared window cap:      500,000 tokens  ──(ratio: 0.4)──>  Compacts at ~200,000 tokens
Active working window:    0 ~ 200k tokens
```

**Why**:
1. **Reduces "lost in the middle"**: retrieval accuracy and instruction adherence stay noticeably sharper below 200k.
2. **Better compaction summaries**: compacting at 80–90% asks a degraded long-context model to summarize itself; compacting around 200k keeps summaries clean.
3. **Avoids tiered long-context surcharges**: prevents requests from crossing provider `cost.tiers` thresholds.

Because `~/.pi/agent/models.json` holds private endpoints, it is **not committed** to this repo. Standard pattern (declare `contextWindow` on custom providers, or use `modelOverrides` on built-in providers):

```json
{
  "providers": {
    "acme": {
      "baseUrl": "https://api.acme.example/v1",
      "apiKey": "$ACME_API_KEY",
      "models": [
        { "id": "acme-big", "contextWindow": 500000, "maxTokens": 64000 }
      ]
    },
    "deepseek": {
      "modelOverrides": {
        "deepseek-flash": { "contextWindow": 500000 }
      }
    }
  }
}
```

> ⚠️ **Boundary**: this is a client-side budget policy, not a server quota. For local or smaller models (32k/128k), declare their real window instead of halving it.

---

## 3. `settings.json` breakdown

### Tool trimming

```json
"defaultTools": ["+codemode"],
"extensions": ["-builtin:llama.cpp", "-builtin:mcp", "-builtin:tool-search"]
```

- **Enable `codemode`**: run batched JS tool chains in one turn to avoid multi-step context round trips.
- **Disable unused built-ins**: keep unused MCP and local runtime tool descriptions out of every system prompt.

### TUI & noise control

```json
"treeFilterMode": "no-tools",
"hideThinkingBlock": true,
"collapseChangelog": true,
"quietStartup": "header",
"notices": { "cacheWarming": true, "compactionCosts": true, "reasoningDrops": true },
"fullscreenExitOutput": "resume-hint"
```

> Only non-default keys are shown; omitted keys keep Pi defaults (e.g. `tuiMode: "fullscreen"`, `fullscreenScrollbar: "auto"`, `cacheWarming: "idle"`, `fullscreenCopyOnSelect: true`, `enableSkillCommands: true`).

- **`treeFilterMode: "no-tools"` & `hideThinkingBlock: true`**: hide verbose tool execution details in `/tree` (toggle all with `ctrl+a` or cycle with `ctrl+o`) and fold reasoning blocks.
- **`notices`**: all three flags default to `false`; they are enabled here to report cache-warming cost, compaction cost, and reasoning-drop alerts.
- **`fullscreenExitOutput: "resume-hint"`**: print a resume hint when exiting fullscreen.
- **`@luan.sh/pi-collapse-transcript` & bundled local extensions**: folds consecutive tool activities into expandable groups. `home/.pi/agent/extensions/` also ships `pi-libtui-appearance.ts` (libtui appearance) and `standalone-tools.ts` + `standalone-tools.json` (detach selected tools and image-bearing `read` calls from folding groups); both depend on the package's internals and must be removed together with `pi-collapse-transcript`.

### Memory scheduling (`pi-observational-memory`)

```json
"observeAfterTokens": 25000,
"reflectAfterTokens": 50000,
"compactAfterTokensMode": "ratio",
"compactAfterTokensRatio": 0.4,
"observerChunkMaxTokens": 120000,
"agentMaxTurns": 8,
"model": { "provider": "deepseek", "id": "deepseek-flash", "thinking": "off" },
"showWorkerNotifications": false
```

- Observes every 25k tokens and reflects at 50k tokens.
- Compacts at ~200k tokens (40% of the 500k cap), retaining ~10k tokens of distilled observations.
- `debugLog` defaults to `false` (omitted from the example); `showWorkerNotifications` defaults to `true` and is set to `false` here to hide routine worker notifications. Set `debugLog: true` to keep trace files under `~/.pi/agent/observational-memory/debug/`.
- Observation pool max/target use their defaults (20k / 10k) and are omitted from the example.

### Outbound alerts (`pi-channels` + `pi-ask-channel-reminder`)

```json
"pi-channels": {
  "adapters": { "feishu": { "type": "feishu", "eventMode": "off" } },
  "routes": { "ops": { "adapter": "feishu", "recipient": "oc_REPLACE_WITH_YOUR_OWN_CHAT_ID" } }
}
```

- **One-way outbound (`eventMode: "off"`)**: pushes long-task completion or stalled-question alerts without accepting inbound commands.
- **Activity-aware reminders**: alerts after 3 minutes of silence on `ask_user_question`, extending to 6 minutes (`afterActivityMs`, defaults to `2 × afterMs`) if terminal keystrokes are detected; set `resetOnActivity: false` to switch back to fixed timing.
- `pi-ask-reminder` is enabled by default when omitted (`enabled: true`, `route: "ops"`, `afterMs: 180000`, `repeatMs: 0`, `maxReminders: 1`, `includeDescriptions: false`, `maxChars: 1500`), so defaults are not repeated in the example; set `enabled: false` if you do not want reminders.

---

## 4. Subagent governance

Managed by `@ssk_dev/pi-subagents-lean` via `home/.pi/agent/agents/`:

1. **`Explore.md` (read-only discovery)**: restricted to `read`, `bash`, `grep`, `find`, `ls`; its `bash` can still redirect into files, so read-only is enforced by the prompt (`prompt_mode: replace`), not by a sandbox; excludes unrelated extensions (`ssh`, `ask`, memory, web search) via `exclude_extensions`; replaces the prompt with a focused code analyzer.
2. **`general-purpose.md` (worker)**: appends concise worker rules (`prompt_mode: append`) keyed by section name to override the delegation and Feishu-notification bullets under `## 运行模式与工具触发` (keep it in sync if that heading changes), blocks `subagent`, `notify`, `copy`, and `move` via `disallowed_tools`, and excludes unrelated extensions (`ssh`, `ask`, memory) via `exclude_extensions`.
3. **`Plan.md`**: disabled (`enabled: false`) so architecture planning stays on the main flagship model.

**Concurrency & isolation (`subagents.json`)**:
- `worktreeIsolation` (default `true`): supports per-call Git worktree isolation (`isolation: "worktree"`).
- `"maxSubagentDepth": 1` & `"fallbackSubagent": "none"`: prevents nested subagents and implicit fallbacks.
- `"scopeModels": true`: subagents may only use models listed in `enabledModels`; anything outside the allowlist is refused before dispatch.

---

## 5. Global rules

Stored in [`home/.pi/agent/AGENTS.md`](home/.pi/agent/AGENTS.md) (synced to `~/.pi/agent/AGENTS.md`); project-level `AGENTS.md` files take precedence. Key principles:

- **Verification & debugging discipline**: inspect code and run real commands before claiming results; keep unrelated changes, existing test assertions, and secrets untouched; stop after 3 failed debugging attempts and list hypotheses.
- **Explicit confirmation for high-risk actions**: require confirmation for `git push`/`commit`, `git reset --hard`/`clean`/`rebase`, `gh pr`/`release` actions, and `sudo`.
- **Subagent dispatch criteria**: keep small single-file reads/edits on the main session; delegate broad read-only search (>3 files) to `Explore` and noisy/bulk edits to `general-purpose`.
- **Delivery checklist**: include verification commands/results on engineering work (state explicitly if not run), plus caveats/assumptions only when non-empty.

---

## 6. Optional add-ons

### 6.1 Documentation & thinking skills

Managed globally under `~/.agents/skills/` via `skills` CLI:

```bash
# Design critique before implementation
npx skills add mattpocock/skills -g -s grilling
npx skills add mattpocock/skills -g -s grill-me
npx skills add mattpocock/skills -g -s grill-with-docs
npx skills add mattpocock/skills -g -s domain-modeling  # grill-with-docs calls grilling and this one; missing either gives a half result

# Technical documentation stylebooks
npx skills add Neeeophytee/agent-stylebooks -g -s github-docs
npx skills add Neeeophytee/agent-stylebooks -g -s google-developer-docs
npx skills add Neeeophytee/agent-stylebooks -g -s microsoft-writing-style
```

See [`docs/gemini.md`](docs/gemini.md) if you run Antigravity CLI (`agy`) alongside Pi and want to isolate agy-only skills.

If you only use agy, the four grill skills are optional: agy ships a built-in `/grill-me` slash command (one question at a time, checks the codebase first), and the built-in wins over a same-named skill. The pi side can also skip installing these skills and leave `~/.agents/skills/` empty without affecting the rest of the config.

### 6.2 Multi-session runtime: Orca (headless server + Web thin client)

Pi runs one session per TUI process. When juggling multiple projects, **Orca** runs the PTY and agent processes inside a Linux/WSL systemd user service (`orca-serve.service`) while exposing an official Web thin client (`web-index.html`) to Chrome/Edge — no Electron desktop app required, resilient to closed windows, and accessible over Tailscale HTTPS.

```text
Windows · Chrome / Edge (loads web-index.html served by orcad)
   │  http://127.0.0.1:6768  (requires WSL2 networkingMode=Mirrored)
   ▼
WSL · orca-serve.service (user unit, auto-attaches --web-client-root)
   ├─ ~/ws/* repositories & worktrees
   ├─ PTYs + agent processes (pi / claude / codex)
   └─ Laptop / Mobile ◀── Tailscale HTTPS (tailscale serve)
```

For full installation commands, `.deb` web bundle extraction, pairing, Secure Context (`tailscale serve`), and operational caveats, see [§6.2 in the Chinese README](README.md#62-多会话运行时orca无头服务端--web-瘦客户端).
