#!/usr/bin/env node
/**
 * tokenlat-recipes / examples / function-call.mjs
 *
 * Recipe 02: chat completions with function calls (tools).
 *
 * Round 1: ask the model a question and offer one local tool, `get_recipe`.
 * If the model returns `finish_reason: "tool_calls"`, THIS script executes the
 * local lookup, appends the assistant tool_calls + a `tool` result message,
 * and makes round 2. The model never executes code on our machine; we do.
 *
 * Requirements: Node.js 18+ (built-in fetch) and a TokenLat API key.
 *
 *   export TOKENLAT_API_KEY="sk-..."      # your TokenLat API key
 *   node examples/function-call.mjs "Use the get_recipe tool to look up recipe id web-search, then tell me which file to run."
 *
 * Options:
 *   --model <id>     chat model (or set TOKENLAT_MODEL)
 *   --max <tokens>   max_tokens per round (default 600)
 *   --json           print the full request/response transcript (no key)
 *
 * Environment:
 *   TOKENLAT_BASE_URL  default https://apicn.tokenlat.com/v1
 *   TOKENLAT_MODEL     default TokenLat-deepseek-v4.1-Flash-1214-特惠版
 *
 * Community recipe, not an official TokenLat SDK. See README for limits.
 */

const argv = process.argv.slice(2);
const flag = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
const has = (k) => argv.includes('--' + k);
const prompt = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--'))).join(' ').trim();

// The local tool's whole world. Keep it deterministic: no network, no secrets.
const RECIPES = {
  'web-search': {
    title: 'Built-in web_search on the Responses API',
    file: 'examples/web-search.mjs',
    run: 'node examples/web-search.mjs "your question"',
  },
};

function getRecipe(id) {
  const key = String(id || '').trim().toLowerCase();
  const r = RECIPES[key];
  if (!r) return { ok: false, error: 'unknown recipe id', known_ids: Object.keys(RECIPES) };
  return { ok: true, id: key, ...r };
}

const TOOLS = [{
  type: 'function',
  function: {
    name: 'get_recipe',
    description: 'Look up a tokenlat-recipes recipe by id. Returns the local example file and run command.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Recipe id. Known ids: web-search.' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
}];

function executeToolCall(call) {
  if (!call || call.type !== 'function' || !call.function) return { ok: false, error: 'unsupported tool call' };
  const name = call.function.name;
  let args;
  try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = {}; }
  if (name === 'get_recipe') return getRecipe(args.id);
  return { ok: false, error: `unknown tool: ${name}` };
}

async function main() {
  if (!prompt) {
    console.error('Usage: node examples/function-call.mjs "Use the get_recipe tool to look up web-search, then tell me which file to run." [--model id] [--max 600] [--json]');
    return 1;
  }
  const apiKey = (process.env.TOKENLAT_API_KEY || '').trim();
  if (!apiKey) {
    console.error('Missing TOKENLAT_API_KEY. Export a TokenLat API key, e.g.  export TOKENLAT_API_KEY="sk-..."');
    return 1;
  }
  const base = (process.env.TOKENLAT_BASE_URL || 'https://apicn.tokenlat.com/v1').replace(/\/+$/, '');
  const model = flag('model') || process.env.TOKENLAT_MODEL || 'TokenLat-deepseek-v4.1-Flash-1214-特惠版';
  const maxTokens = Number(flag('max') || 600);
  const messages = [{ role: 'user', content: prompt }];
  const transcript = [];
  let lastJson = null;

  async function chat(round) {
    const body = { model, messages, tools: TOOLS, tool_choice: 'auto', max_tokens: maxTokens };
    let res, text;
    try {
      res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
      text = await res.text();
    } catch (e) { console.error(`Round ${round} request failed: ${e.message}`); return null; }
    if (!res.ok) { console.error(`Round ${round} HTTP ${res.status}: ${text.slice(0, 500)}`); return null; }
    try { return JSON.parse(text); } catch { console.error(`Round ${round} non-JSON: ${text.slice(0, 300)}`); return null; }
  }

  for (let round = 1; round <= 4; round++) {
    const json = await chat(round);
    if (!json) return 3;
    lastJson = json;
    transcript.push({ round, response: json });
    const choice = (json.choices || [])[0];
    const msg = choice && choice.message;
    if (!msg) { console.error('No choices[0].message in response'); return 3; }
    messages.push(msg);
    if (choice.finish_reason === 'tool_calls' || (msg.tool_calls && msg.tool_calls.length)) {
      if (!msg.tool_calls || !msg.tool_calls.length) { console.error('finish_reason=tool_calls but message.tool_calls is empty'); return 3; }
      for (const call of msg.tool_calls) {
        const result = executeToolCall(call);
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
        transcript.push({ round, local_tool_call: { name: call.function && call.function.name, arguments: call.function && call.function.arguments }, local_tool_result: result });
      }
      messages[0] = { role: 'user', content: prompt };
      continue; // ask the model again with the tool result(s)
    }
    if (has('json')) { console.log(JSON.stringify({ model, prompt, transcript, usage: json.usage }, null, 2)); return 0; }
    console.log(`prompt: ${prompt}`);
    console.log(`model: ${json.model || model}`);
    for (const t of transcript) {
      if (t.response) {
        const m = (t.response.choices || [])[0]?.message || {};
        if (m.tool_calls && m.tool_calls.length) {
          for (const c of m.tool_calls) console.log(`round ${t.round}: model requested local tool · ${c.function.name}(${c.function.arguments})`);
        }
        if (m.content) console.log(`round ${t.round} assistant: ${String(m.content).trim()}`);
      } else if (t.local_tool_call) {
        console.log(`local tool result: ${JSON.stringify(t.local_tool_result)}`);
      }
    }
    const usage = json.usage || {};
    console.log(`usage: total_tokens=${usage.total_tokens ?? 'n/a'} (prompt=${usage.prompt_tokens ?? 'n/a'} completion=${usage.completion_tokens ?? 'n/a'})`);
    return 0;
  }
  console.error('Stopped after 4 rounds: model kept requesting tools without a final answer.');
  return 4;
}

main().then(code => { process.exitCode = code; }).catch(err => { console.error(err && err.stack ? err.stack : String(err)); process.exitCode = 1; });
