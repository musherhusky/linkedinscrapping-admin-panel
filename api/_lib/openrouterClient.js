import OpenAI from 'openai'

export function createOpenRouterClient({ apiKey = process.env.OPENROUTER_API_KEY } = {}) {
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is required')
  return new OpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })
}

export function getAssistantModel() {
  return process.env.ASSISTANT_MODEL || 'anthropic/claude-opus-5'
}
