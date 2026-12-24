#!/usr/bin/env node
/**
 * tokenlat-recipes / examples / web-search.mjs
 *
 * Ask TokenLat's Responses API a question and let the model use its
 * server-side `web_search` tool. The answer comes back with citations.
 *
 * Requirements: Node.js 18+ (built-in fetch) and a TokenLat API key.
 *
 *   export TOKENLAT_API_KEY="sk-..."      # your TokenLat API key
 *   node examples/web-search.mjs "What is an AI API gateway and what are its typical capabilities?"
 *
 * Options:
 *   --model <id>     model to use (or set TOKENLAT_MODEL)
 *   --max <tokens>   max_output_tokens (default 1200)
 *   --json           print the raw JSON response
 *
 * Environment:
 *   TOKENLAT_BASE_URL  default https://apicn.tokenlat.com/v1
 *   TOKENLAT_MODEL     default model used in the public demo (override as needed)
 *
 * Community recipe, not an official TokenLat SDK. See README for limits.
 *
 * v3 (2026-12-24): natural exit via process.exitCode (no process.exit calls),
 * and clearer console labels: web_search_items (response items) vs tool_usage
 * (server-side search usage).
 */

const argv = process.argv.slice(2);
const flag = (k) => {
  const i = argv.indexOf('--' + k);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (k) => argv.includes('--' + k);

const query = argv
  .filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')))
  .join(' ')
  .trim();

async function main() {
  if (!query) {
    console.error('Usage: node examples/web-search.mjs "your question" [--model id] [--max 1200] [--json]');
    return 1;
  }

  const apiKey = (process.env.TOKENLAT_API_KEY || '').trim();
  if (!apiKey) {
    console.error('Missing TOKENLAT_API_KEY. Export a TokenLat API key, e.g.  export TOKENLAT_API_KEY="sk-..."');
    return 1;
  }

  const base = (process.env.TOKENLAT_BASE_URL || 'https://apicn.tokenlat.com/v1').replace(/\/+$/, '');
  const model = flag('model') || process.env.TOKENLAT_MODEL || 'TokenLat-deepseek-v4.1-Flash-1214-特惠版';
  const maxOut = Number(flag('max') || 1200);

  const body = {
    model,
    input: query,
    tools: [{ type: 'web_search' }],
    max_output_tokens: maxOut,
  };

  let res, text;
  try {
    res = await fetch(`${base}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    text = await res.text();
  } catch (e) {
    console.error(`Request failed: ${e.message}`);
    return 2;
  }

  if (!res.ok) {
    console.error(`HTTP ${res.status}: ${text.slice(0, 500)}`);
    return 3;
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    console.error(`Non-JSON response: ${text.slice(0, 300)}`);
    return 3;
  }

  if (has('json')) {
    console.log(JSON.stringify(json, null, 2));
    return 0;
  }

  const output = json.output || [];
  const answers = [];
  const citations = [];
  const searchItems = [];

  for (const item of output) {
    if (item.type === 'web_search_call') {
      searchItems.push(item);
    } else if (item.type === 'message') {
      for (const part of item.content || []) {
        if (part.type === 'output_text' && part.text) answers.push(part.text);
        for (const ann of part.annotations || []) {
          if (ann.type === 'url_citation') citations.push(ann);
        }
      }
    }
  }

  const answer = (answers.join('\n') || (json.output_text || '')).trim();
  const seen = new Set();
  const uniqueSources = citations.filter((a) => {
    const u = a.url || '';
    if (!u || seen.has(u)) return false;
    seen.add(u);
    return true;
  });

  console.log(`query: ${query}`);
  console.log(
    `status: ${json.status} · web_search_items: ${searchItems.length}` +
      (json.status !== 'completed' ? ` · incomplete: ${JSON.stringify(json.incomplete_details || {})}` : '')
  );
  console.log('--- answer ---');
  console.log(answer ? answer.slice(0, 6000) : '(no answer text)');
  if (searchItems.length) {
    const queries = searchItems.map((o) => (o.action && o.action.query) || '').filter(Boolean);
    if (queries.length) console.log('--- queries in web_search_call items ---\n  ' + queries.join('\n  '));
  }
  console.log(`--- sources (${uniqueSources.length}) ---`);
  uniqueSources.slice(0, 12).forEach((a, i) => {
    console.log(`  [${i + 1}] ${a.title || ''} · ${a.url}${a.publish_time ? ' · ' + a.publish_time : ''}`);
  });
  const toolUsage = json.usage && json.usage.tool_usage;
  console.log(
    'usage: ' + (json.usage ? JSON.stringify(json.usage.total_tokens) : 'n/a') + ' tokens' +
      (toolUsage ? ' · tool_usage: ' + JSON.stringify(toolUsage) : '')
  );
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error(err && err.stack ? err.stack : String(err));
    process.exitCode = 1;
  });
