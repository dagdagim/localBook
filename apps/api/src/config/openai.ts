import OpenAI from 'openai';
import { env } from './env.js';
import { ServiceUnavailableError } from '../utils/errors.js';

let openaiClient: OpenAI | null = null;

export function getOpenAIClientOptional(): OpenAI | null {
  if (openaiClient) return openaiClient;
  if (!env.OPENAI_API_KEY) return null;
  openaiClient = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  return openaiClient;
}

export function requireOpenAIClient(): OpenAI {
  const client = getOpenAIClientOptional();
  if (!client) {
    throw new ServiceUnavailableError(
      'Ask LocalBook AI requires OPENAI_API_KEY to be configured on the server.',
      'OPENAI_NOT_CONFIGURED',
    );
  }
  return client;
}

export function setOpenAIClientForTest(client: OpenAI | null) {
  openaiClient = client;
}
