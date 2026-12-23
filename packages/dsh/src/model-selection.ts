/**
 * DSHelm model selection composition for current DSH Agent creation.
 *
 * Current hosts read the provider/model/reasoningEffort route from
 * `agentOptions` at Agent creation and record it as the session request
 * header. `installModelSelection(agentCtx)` only adds the model-switch
 * notice between successive requests, so the actual route is supplied through
 * `agentOptions` alongside this helper.
 */
import type { Context } from '@deepseek-ai/cordis'
import { installModelSelection, type ModelSelection } from '@deepseek-ai/dsh-agent'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'

/** Install the model-switch notice in an unpublished agent scope. */
export function installDSHelmSelection(agentCtx: Context, _selection?: ModelSelection): () => void {
  return installModelSelection(agentCtx)
}

/** Build the official `ModelSelection` from DSHelm's resolved policy. */
export function toModelSelection(resolved: {
  readonly provider: string
  readonly model: string
  readonly reasoning?: string
}): ModelSelection {
  return {
    provider: resolved.provider,
    model: resolved.model,
    ...(resolved.reasoning !== undefined
      ? { reasoningEffort: ReasoningEffortId(resolved.reasoning) }
      : {}),
  }
}
