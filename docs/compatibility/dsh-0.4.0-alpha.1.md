# DeepSeek Harness 0.4.0-alpha.1 migration and qualification

Status: **0.4.0-alpha.1 verified (Linux real-host lane)**; **0.3.0-rc.5 compatibility lane verified**; **0.4.0 stable static-interface-only** (not published at verification time).

## What changed in the host

DSH 0.4.0-alpha.1 moves the adapter seams that DSHelm used in 0.1/0.2-era releases:

- Session storage split into `@deepseek-ai/dsh-session-store` (`SessionStore`) and `@deepseek-ai/dsh-session-data-persisted` (`PersistedSessionDataService`, providing `sessionData`). Sessions are created from durable data via `sessionData.create(buildSessionHeader(id))` → `sessions.prepare(data, { mode: 'create' })` → `sessions.enter` / `sessions.announce`; `ctx.sessions.create` is gone.
- Session projection registration is asynchronous: `await ctx.sessionProjections.register(definition)` returns a handle whose `stateOf(session)` folds state. Projection definitions carry `stateSchema`, `init/apply`, and `wire: { viewSchema, view }`; the synchronous `snapshot(session).values` shape is gone.
- Model routing travels through `AgentOptions` (provider/model/reasoningEffort) at `ctx.agents.create({ agentOptions, setup })`; `installModelSelection(agentCtx)` only notifies model switching and accepts no selection argument. DSHelm's subagent provider now asks `ctx.agents.create` for a child agent and uses `agent.followup` / `agent.whenIdle` / `agent.cancel` instead of the removed `startInProcessRun` driver.
- Subagent provider registration is `ctx.subagents.registerProvider` with `start(request: ResolvedSubagentStartRequest)`; request carries `prompt: ContentBlock[]`, `parent: Agent`, `agentOptions`, `cwd`, `signal`. `SubagentCapabilities` is `{ agentOptions, agentPreset, depthLimit }`.
- Keyless agent composition requires a session projection registry plus a tool root registry: `@deepseek-ai/dsh-tool-registry-native` supplies the native root and `@deepseek-ai/dsh-working-directory` + `@deepseek-ai/dsh-fs-local` satisfy `SubagentRuntime`'s `workingDirectory` injection.
- Settings has no static `installSettingsSection` / `settingsNamespace` imports; DSHelm reads the static `config.user` layer and project `.dshelm/config.jsonc` layer.
- The Web client injects `@deepseek-ai/dsh-client-ui-slots` and `@deepseek-ai/dsh-client-ui-conversation`; `@deepseek-ai/dsh-client-runtime` no longer exists. Sessions snapshot exposes `ids`/`byId` without `current`; the current session is derived from `retainedBy.mainView > 0`. The control plane panel registers on `sidebar.panellist` (list) and `main` (keyed).

## Qualification lanes

| DSH host | Engines range | Qualification | Evidence |
| --- | --- | --- | --- |
| `0.4.0-alpha.1` | supported | **verified** | keyless host composition + request/header execution contract + 133 tests + real profile boot + Playwright Web UI opened DSHelm panel with no console issues |
| `0.3.0-rc.5` | supported | **verified** | same keyless suite + real profile boot + Playwright Web UI opened DSHelm panel with no console issues |
| `0.4.0` (unpublished) | supported | **static-only** | upstream interface comparison only; no runtime claim |
| `0.3.0-rc.6+`, `0.4.0-alpha.2+` | supported | candidate | inside `engines.dsh` range, not yet qualified |
| outside range | unsupported | unsupported | engines gate rejects install |

`classifyDshHostVersion()` in `@dshelm/dsh` implements this ledger and `dshelm doctor` reports a **DSH host qualification** row so an unqualified runtime is visible instead of silently assumed compatible. `compatibility.json` records `0.4.0-alpha.1` as the tested package baseline; `0.4.0` static-only is listed as a static target, never as runtime-verified.

## Verification commands

From a checkout with pnpm 11.7.0 + Node >= 22.19.0:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test          # 23 files / 133 tests
pnpm build
pnpm docs:check
pnpm package:check
pnpm compat:candidate-check
node packages/cli/dist/index.js doctor
```

Real-host notes:

- The workspace dev graph pins DSH 0.4.0-alpha.1 packages and overrides Zod to 4.6.6 to match the host's schema identity. No new `minimumReleaseAgeExclude` entries are added: pnpm 11's default 24-hour `minimumReleaseAge` gate applies, so a clean `pnpm install --frozen-lockfile` becomes eligible once the newest added dependency (`@deepseek-ai/dsh-tool-registry-native@0.4.0-alpha.1`, published 2026-12-23T14:23:47.593Z) is 24 hours old — 2026-12-24T14:23:47.593Z, i.e. 2026-12-24 22:23:47 Beijing time. `koffi: true` in `allowBuilds` is required by `@deepseek-ai/dsh-fs-local`'s native build; the release-age policy is not waived.
- `@dshelm/core`, `@dshelm/model-knowledge` and `@dshelm/dsh` are unpublished sibling workspace packages. Packing the closure works; installing the single `@dshelm/dsh` tarball alone fails package resolution, so the tarballs must be installed together until the packages are published.
- On both live hosts the profile had `bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "@dshelm/dsh"]`, booted `--profile web`, and the DSHelm sidebar panel opened ("DSHelm Control Plane — Waiting for host projection...") with zero page errors/console warnings. No credentialed model call was made; model/request proof is the keyless synthetic-adapter lane.
