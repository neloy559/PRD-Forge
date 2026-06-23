// AI Provider — uses z-ai-web-dev-sdk for all AI calls
// Grounding: default to Z.AI free-tier Flash, escalate only on explicit need

import fs from 'fs';
import path from 'path';
import os from 'os';
import ZAI from 'z-ai-web-dev-sdk';

export type TaskComplexity = 'routine' | 'complex' | 'user_escalated';

export interface ProviderRoute {
  provider: 'zai';
  model: string;
  isFreeTier: boolean;
  description: string;
}

// Load Z.AI config from the same locations as z-ai-web-dev-sdk
function loadZaiConfig() {
  const configPaths = [
    path.join(process.cwd(), '.z-ai-config'),
    path.join(os.homedir(), '.z-ai-config'),
    '/etc/.z-ai-config',
  ];

  for (const filePath of configPaths) {
    try {
      const configStr = fs.readFileSync(filePath, 'utf-8');
      const config = JSON.parse(configStr);
      if (config.baseUrl && config.apiKey) {
        return config;
      }
    } catch {
      // Continue to next path
    }
  }

  throw new Error('Z.AI configuration not found. Create .z-ai-config in project root, home dir, or /etc/');
}

const zaiConfig = loadZaiConfig();
const zai = new ZAI(zaiConfig);

const FLASH_MODEL = 'glm-4-flash';
const FLAGSHIP_MODEL = 'glm-4-plus';

/**
 * Route a task to the appropriate AI model.
 */
export function routeForTask(
  complexity: TaskComplexity,
  _costBudgetRemaining: boolean = true
): ProviderRoute {
  switch (complexity) {
    case 'routine':
      return {
        provider: 'zai',
        model: FLASH_MODEL,
        isFreeTier: true,
        description: 'Z.AI Free Flash — fast, cost-free for routine tasks',
      };
    case 'complex':
      return {
        provider: 'zai',
        model: FLAGSHIP_MODEL,
        isFreeTier: false,
        description: 'Z.AI Flagship — deeper reasoning for complex tasks',
      };
    case 'user_escalated':
      return {
        provider: 'zai',
        model: FLAGSHIP_MODEL,
        isFreeTier: false,
        description: 'Z.AI Flagship — user-requested maximum quality',
      };
    default:
      return {
        provider: 'zai',
        model: FLASH_MODEL,
        isFreeTier: true,
        description: 'Z.AI Free Flash — default fallback',
      };
  }
}

export interface AICompletionResult {
  text: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Generate text completion using the Z.AI SDK.
 */
export async function generateCompletion(
  route: ProviderRoute,
  options: {
    system?: string;
    prompt: string;
    messages?: Array<{ role: string; content: string }>;
  }
): Promise<AICompletionResult> {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

  if (options.system) {
    messages.push({ role: 'system', content: options.system });
  }

  if (options.messages) {
    for (const msg of options.messages) {
      messages.push({ role: msg.role as 'system' | 'user' | 'assistant', content: msg.content });
    }
  }

  // Add the final prompt as user message if no messages provided it
  if (options.prompt && (!options.messages || options.messages.length === 0)) {
    messages.push({ role: 'user', content: options.prompt });
  }

  const result = await zai.chat.completions.create({
    model: route.model,
    messages,
  });

  return {
    text: result.choices?.[0]?.message?.content || '',
    usage: result.usage ? {
      promptTokens: result.usage.prompt_tokens || 0,
      completionTokens: result.usage.completion_tokens || 0,
      totalTokens: result.usage.total_tokens || 0,
    } : undefined,
  };
}

/**
 * Estimate token cost for tracking.
 */
export function estimateCostUsd(
  route: ProviderRoute,
  inputTokens: number,
  outputTokens: number
): number {
  if (route.isFreeTier) return 0;
  return (inputTokens / 1_000_000) * 1.4 + (outputTokens / 1_000_000) * 4.4;
}