// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest'
import { createOpenRouterClient, getAssistantModel } from './openrouterClient.js'

describe('createOpenRouterClient', () => {
  afterEach(() => { delete process.env.OPENROUTER_API_KEY })

  it('throws when no API key is configured', () => {
    expect(() => createOpenRouterClient({ apiKey: undefined })).toThrow('OPENROUTER_API_KEY')
  })

  it('points the client at the OpenRouter base URL', () => {
    const client = createOpenRouterClient({ apiKey: 'test-key' })
    expect(client.baseURL).toBe('https://openrouter.ai/api/v1')
  })
})

describe('getAssistantModel', () => {
  afterEach(() => { delete process.env.ASSISTANT_MODEL })

  it('defaults to anthropic/claude-opus-5', () => {
    expect(getAssistantModel()).toBe('anthropic/claude-opus-5')
  })

  it('reads ASSISTANT_MODEL when set', () => {
    process.env.ASSISTANT_MODEL = 'anthropic/claude-sonnet-5'
    expect(getAssistantModel()).toBe('anthropic/claude-sonnet-5')
  })
})
