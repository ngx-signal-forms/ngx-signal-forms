import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';
/** US dollars per million tokens of `MODEL`. */
const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 };

/**
 * Asks Claude for JSON. The `system` text is cached, so it costs little after
 * the first question.
 *
 * @param {{ system: string, prompt: string, schema: object }} question
 * @returns {Promise<{ answer: any, dollars: number }>}
 */
export async function ask({ system, prompt, schema }) {
  // Signs in with `ANTHROPIC_API_KEY` or with the profile of `ant auth login`.
  const client = new Anthropic();
  const message = await client.beta.messages
    .stream({
      model: MODEL,
      max_tokens: 32_000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: {
        effort: 'high',
        format: { type: 'json_schema', schema },
      },
      system: [
        { type: 'text', text: system, cache_control: { type: 'ephemeral' } },
      ],
      messages: [{ role: 'user', content: prompt }],
    })
    .finalMessage();
  if (message.stop_reason !== 'end_turn')
    throw new Error(`Claude stopped early: ${message.stop_reason}`);
  const text = message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
  return { answer: JSON.parse(text), dollars: cost(message.usage) };
}

export function cost(usage) {
  return (
    (usage.input_tokens * PRICE.input +
      (usage.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
      (usage.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
      usage.output_tokens * PRICE.output) /
    1e6
  );
}

/**
 * Runs `work` for each item, a few at a time. The first item runs alone,
 * because the others can only read the cache after it is written. A failed
 * item does not stop the rest.
 *
 * @returns {Promise<PromiseSettledResult<any>[]>} in the order of `items`
 */
export async function askAll(items, work, jobs = 4) {
  const results = [];
  const run = async (index) => {
    [results[index]] = await Promise.allSettled([work(items[index])]);
  };
  if (items.length > 0) await run(0);
  let next = 1;
  const lane = async () => {
    while (next < items.length) await run(next++);
  };
  await Promise.all(Array.from({ length: jobs }, lane));
  return results;
}
