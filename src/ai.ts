// ===== Optional AI Integration (Text-Only) =====

export interface CollapseAIContext {
  cycleCount: number;
  entropy: number;
  stress: number;
  tempoBias: number;
  colorBias: number;
  motionBias: number;
  notesRemoved: number;
  ruleMode: string;
  lastMutation: string;
  lastRuleChange: string;
}

/**
 * Generate a short text fragment after collapse using OpenAI API
 * This is OPTIONAL and the system works fully without it
 */
export async function generateCollapseText(context: CollapseAIContext): Promise<string | null> {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;

  // If no API key, return null (system continues normally)
  if (!apiKey || apiKey === 'your_key_here') {
    return null;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You write funny, friendly one-liners for non-technical people. Respond with a single short sentence (max 12 words). Make it simple, playful, and easy to understand. Avoid technical terms, avoid emojis, avoid jargon.',
          },
          {
            role: 'user',
            content: `Cycle ${context.cycleCount}. Stress ${context.stress.toFixed(2)}. Last change: ${context.lastRuleChange}. Write a funny, simple sentence anyone can understand about a system "reset".`,
          },
        ],
        max_tokens: 24,
        temperature: 0.8,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();

    return text || null;
  } catch (error) {
    console.warn('AI text generation failed:', error);
    return null;
  }
}

/**
 * Alternative: Static collapse messages (no API required)
 * Uncomment this and replace generateCollapseText content to use static messages
 */
const STATIC_COLLAPSE_MESSAGES = [
  'I tripped, laughed, and stood up slightly different.',
  'That was a dramatic sneeze. I feel brand new.',
  'Oops. I dropped the vibe and picked up a new one.',
  'Reset complete. I forgot the rules on purpose.',
  'I broke myself to see if I could glow.',
  'Tiny disaster. Huge personality update.',
  'Well, that escalated. I like the new me.',
  'I hit refresh on reality. Results may vary.',
  'Spilled a little chaos. Wiped it with style.',
  'I fell apart, then rebuilt with extra sparkle.',
];

export function generateStaticCollapseText(cycleCount: number): string {
  return STATIC_COLLAPSE_MESSAGES[cycleCount % STATIC_COLLAPSE_MESSAGES.length];
}
