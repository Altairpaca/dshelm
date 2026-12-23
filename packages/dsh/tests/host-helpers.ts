import type { Context } from '@deepseek-ai/cordis'
import LlmRuntime from '@deepseek-ai/dsh-llm'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import * as ToolRegistryNative from '@deepseek-ai/dsh-tool-registry-native'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import LocalFileSystem from '@deepseek-ai/dsh-fs-local'
import WorkingDirectoryService from '@deepseek-ai/dsh-working-directory'
import { SessionId, buildSessionHeader, type Session } from '@deepseek-ai/dsh-session'

/**
 * Compose the current DSH host's keyless plugin graph (no credentials, no
 * persistence backend): real LLM registry, session store/data, projections,
 * filesystem/working directory, system prompt, tools, agents, subagents, loop.
 */
export async function composeKeylessHost(ctx: Context): Promise<void> {
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionStore)
  await ctx.plugin(LocalFileSystem)
  await ctx.plugin(WorkingDirectoryService, { defaultDirectory: process.cwd() })
  await ctx.plugin(SystemPrompt, { persona: '' })
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(ToolRegistryNative)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(SubagentRuntime)
  await ctx.plugin(AgentLoop, { agents: [] })
}

/** Compose the current host's in-memory session-data + session-store pair (no persistence backend). */
export async function installInMemorySessions(ctx: Context): Promise<void> {
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionStore)
}

/** Create and announce one empty store-owned Session for projection tests. */
export async function createEmptySession(ctx: Context, id: string): Promise<{ session: Session; dispose: () => Promise<void> }> {
  const sessionData = (ctx as unknown as { sessionData: { create(header: ReturnType<typeof buildSessionHeader>): Promise<{ close(): Promise<void> }> } }).sessionData
  const sessions = ctx.sessions as unknown as {
    prepare(data: unknown, options: { mode: 'create' }): Session
    enter(session: Session): () => void
    announce(session: Session): void
  }
  const data = await sessionData.create(buildSessionHeader(SessionId(id)))
  const session = sessions.prepare(data, { mode: 'create' })
  const detach = sessions.enter(session)
  sessions.announce(session)
  return {
    session,
    dispose: async () => {
      detach()
      await data.close()
    },
  }
}
