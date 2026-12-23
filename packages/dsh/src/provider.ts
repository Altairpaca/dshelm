/**
 * DSHelm subagent provider: maps resolved policy onto the current DSH
 * SubagentStartRequest fields (agentOptions, label, prompt, parent, signal)
 * and runs the child as a one-shot local Agent through the public AgentRegistry.
 *
 * Current hosts (0.3/0.4) no longer publish
 * `@deepseek-ai/dsh-subagent-in-process-driver`; a non-continuable provider
 * implements `start()` and returns a `SubagentRun` handle (`id`, `result`,
 * `dispose`). Fail-loud contract: policy fields the current request shape
 * cannot carry are rejected instead of silently ignored.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { SubagentProvider, SubagentRun, SubagentResult, ResolvedSubagentStartRequest } from '@deepseek-ai/dsh-subagent'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { ResolvedAgentPolicy } from '@dshelm/core'
import type { DSHelmPolicyServiceFace } from './service.ts'
import { installDSHelmSelection, toModelSelection } from './model-selection.ts'
import { snapshotSessionLog } from './session-log-compat.ts'

export const DSHELM_PROVIDER_NAME = 'dshelm'
const ROLE_LABEL_PREFIX = 'dshelm:'

/**
 * Start-time capabilities this provider truthfully supports on current DSH.
 * The shared object is structural so it compiles across the supported host
 * releases (0.3 rc line and 0.4 alpha line); absent capability keys are false.
 */
const DSHELM_SUBAGENT_CAPABILITIES = Object.freeze({
  agentOptions: true,
  agentPreset: false,
  depthLimit: true,
})

export interface DSHelmProviderOptions {
  /** Host context used to create the child Agent through the public registry. */
  readonly ctx?: Context
  readonly service: DSHelmPolicyServiceFace
  /** Resolve the category for a role label (e.g. planner/worker/reviewer). */
  readonly categoryForRole: (role: string) => string
  /** Record the delegation + publish control-plane snapshots. */
  readonly sessionIdOf: (request: ResolvedSubagentStartRequest) => string
}

/**
 * Build the child's first-request config seed. Retained for callers that
 * construct a persisted seed; the live provider now passes the route through
 * the official AgentRegistry `agentOptions` at creation.
 */
export function childRequestHeaderSeed(resolved: ResolvedAgentPolicy): SessionEvent[] {
  const config: { provider: string; model: string; reasoningEffort?: string } = {
    provider: resolved.provider,
    model: resolved.model,
    ...(resolved.reasoning !== undefined ? { reasoningEffort: resolved.reasoning } : {}),
  }
  return [
    {
      type: 'request/header',
      seq: 0,
      time: Date.now(),
      data: { header: { config }, reason: 'initial' },
    } as unknown as SessionEvent,
  ]
}

function finalAssistantContent(session: unknown): SubagentResult['output'] {
  let output: SubagentResult['output'] = []
  for (const event of snapshotSessionLog(session)) {
    if (event.type !== 'assistant/message') continue
    const content = event.data.message.content.filter((block) => block.type === 'text')
    if (content.length > 0) output = content
  }
  return output
}

export function createDSHelmProvider(options: DSHelmProviderOptions): SubagentProvider {
  return {
    name: DSHELM_PROVIDER_NAME,
    capabilities: DSHELM_SUBAGENT_CAPABILITIES,
    inheritsParentContext: false,
    start: async (request: ResolvedSubagentStartRequest): Promise<SubagentRun> => {
      const role = roleFromLabel(request.label)
      if (role === undefined) {
        throw new Error(`dshelm provider: request label must start with "${ROLE_LABEL_PREFIX}"`)
      }
      const resolved = await options.service.resolve({ category: options.categoryForRole(role) })
      if (resolved.tools !== undefined && ((resolved.tools.allow?.length ?? 0) > 0 || (resolved.tools.deny?.length ?? 0) > 0)) {
        throw new Error('dshelm provider: toolFilter policy is not representable in the current DSH SubagentStartRequest; remove tools.allow/tools.deny or apply the restriction through a preset')
      }
      const ctx = options.ctx
      if (ctx === undefined) throw new Error('dshelm provider: host context is unavailable')
      if (request.signal.aborted) throw new Error('dshelm provider: start aborted before launch')
      options.service.recordDelegation(resolved, options.sessionIdOf(request))

      const selection = toModelSelection(resolved)
      const handle = await ctx.agents.create({
        meta: {
          cwd: request.cwd,
          origin: 'subagent',
          ...(request.parent !== undefined ? { parentSession: request.parent.id } : {}),
        },
        agentOptions: selection,
        setup: (agentCtx) => {
          installDSHelmSelection(agentCtx, selection)
          if (resolved.persona !== undefined) {
            agentCtx.systemPrompt.section({ name: 'deployment:persona', order: 0, text: resolved.persona })
          }
        },
      })
      const { agent } = handle
      const onAbort = (): void => {
        agent.cancel({ kind: 'parent' })
      }
      request.signal.addEventListener('abort', onAbort, { once: true })
      const cleanup = (): void => {
        request.signal.removeEventListener('abort', onAbort)
      }
      let disposed = false
      const dispose = async (): Promise<void> => {
        if (disposed) return
        disposed = true
        cleanup()
        await handle.dispose()
      }
      try {
        agent.followup(createUserMessage({
          content: request.prompt,
          source: { kind: 'user' },
        }))
      } catch (error) {
        await dispose()
        throw error
      }
      const result: Promise<SubagentResult> = (async () => {
        try {
          await agent.whenIdle()
          return {
            output: finalAssistantContent(agent.session),
            ...(request.signal.aborted ? { stopReason: 'aborted' as const } : { stopReason: 'completed' as const }),
          }
        } catch (error) {
          const diagnostic = String(error instanceof Error ? error.message : error).slice(0, 4096)
          return { output: [], stopReason: 'error' as const, diagnostic }
        } finally {
          cleanup()
        }
      })()
      return { id: agent.session.id, result, dispose }
    },
  }
}

export function roleFromLabel(label: string | undefined): string | undefined {
  if (label === undefined || !label.startsWith(ROLE_LABEL_PREFIX)) return undefined
  const role = label.slice(ROLE_LABEL_PREFIX.length)
  return role.length === 0 ? undefined : role
}

/** Wire the provider into a live context (fiber-owned). */
export function registerDSHelmProvider(ctx: Context, options: DSHelmProviderOptions): () => void {
  return ctx.subagents.registerProvider(createDSHelmProvider({ ...options, ctx }))
}
