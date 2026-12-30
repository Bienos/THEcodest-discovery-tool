const Anthropic = require('@anthropic-ai/sdk');
// Reads one JSON value out of the reply: the whole text, a code fence, or the outermost braces.
const parse = text => { for (const t of [text, /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1], text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)]) if (t) try { return JSON.parse(t); } catch {} throw {code: 'invalid_json'}; };
module.exports = ({model}) => {
  const client = new Anthropic({maxRetries: 2});
  return async ({prompt, web, signal, who}) => {
    const messages = [{role: 'user', content: prompt}], started = Date.now(); let input = 0, cached = 0, output = 0, searches = 0, container;
    try {
      for (let turn = 0; turn < 5; turn++) {
        const reply = await client.beta.messages.stream({model, max_tokens: 16000, messages, output_config: {effort: web ? 'low' : 'medium'}, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
          ...(web && {tools: [{type: 'web_search_20260318', name: 'web_search', max_uses: 4}]}), ...(container && {container})}, {signal}).finalMessage();
        const u = reply.usage; input += u.input_tokens + (u.cache_creation_input_tokens || 0); cached += u.cache_read_input_tokens || 0; output += u.output_tokens; searches += u.server_tool_use?.web_search_requests || 0; container = reply.container?.id || container;
        if (reply.stop_reason === 'pause_turn') { messages.push({role: 'assistant', content: reply.content}); continue; }
        // Counts only, never the prompt: it holds people's details.
        console.log(JSON.stringify({ai: web ? 'research' : 'draft', who, model: reply.model, input, cached, output, searches, seconds: Math.round((Date.now() - started) / 1000)}));
        if (reply.stop_reason === 'refusal') throw {code: 'refused'};
        if (reply.stop_reason !== 'end_turn') throw {code: 'invalid_json'};
        let last = -1; reply.content.forEach((b, i) => { if (!['text', 'thinking', 'redacted_thinking', 'fallback'].includes(b.type)) last = i; });
        return parse(reply.content.slice(last + 1).filter(b => b.type === 'text').map(b => b.text).join(''));
      }
      throw {code: 'invalid_json'};
    } catch (e) {
      if (e?.code && !(e instanceof Error)) throw e;
      if (signal?.aborted || e instanceof Anthropic.APIUserAbortError) throw {code: 'cancelled'};
      console.error(JSON.stringify({ai: 'failed', who, status: e?.status, type: e?.error?.error?.type || e?.name}));
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e?.status === 402) throw {code: 'sampling_disabled'};
      if (e instanceof Anthropic.RateLimitError) throw {code: 'rate_limited'};
      throw {code: 'upstream_error'};
    }
  };
};
