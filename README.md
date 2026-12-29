# tokenlat-recipes

Small, tested recipes for building with **TokenLat** APIs — copy, run, verify.

> **Community project.** This is a personal collection by Li Sisi, TokenLat architecture team — not an official TokenLat repository. The official docs live at [docs.tokenlat.com](https://docs.tokenlat.com/).

![tokenlat-recipes — TokenLat Responses API built-in web_search terminal demo](assets/hero.png)

[TokenLat](https://tokenlat.com/zh) · [LatCraft](https://latcraft.tokenlat.com/) · [docs](https://docs.tokenlat.com/)

**In one line:** small, tested TokenLat API recipes you can copy and run; each one says what it does and where it stops.

**Start here:** [Recipe 01 — built-in `web_search`](#recipe-01--built-in-web_search-on-the-responses-api) · [Recipe 02 — function calls with a local tool](#recipe-02--chat-completions-with-function-calls-tools)  
**New this week:** Recipe 02 shipped 2026-12-28 — [v4.1.0 release notes](https://github.com/tt81086-star/tokenlat-recipes/releases/tag/v4.1.0).

If a recipe saves you a detour, a ☆ helps another developer find it.

---

## New to TokenLat? Start here

**What is TokenLat?** TokenLat is a cloud platform for calling AI models through one API. You sign in, create an API key (a secret string, like a password for your program), and send requests to its endpoint. **LatCraft** is TokenLat's agent workshop — you do not need it for this first recipe.

**What is this repo, exactly?** It is a small GitHub repository of plain **Node.js** code examples ("recipes"). It is **not** a LatCraft skill or plugin, not an app, and not an official SDK. A recipe is a Markdown guide + one runnable `.mjs` JavaScript file. There is no build step and no `npm install`.

**Zero to first answer (about 3 minutes):**

1. Create a TokenLat API key in the TokenLat console.
2. Install Node.js 18+ (open a terminal and check `node --version`).
3. Download this repo (green **Code** button → Download ZIP, or `git clone`), then open a terminal in that folder.
4. Give the script your key as an environment variable (never put it in the file):
   - macOS / Linux / Git Bash: `export TOKENLAT_API_KEY="sk-..."`
   - Windows PowerShell: `$env:TOKENLAT_API_KEY = "sk-..."`
5. Run: `node examples/web-search.mjs "What is an AI API gateway and what are its typical capabilities?" --max 2000`
6. You should see an answer, then a list of sources — or a message that the model chose not to search (see "the gotchas" below).

No key yet? You can still read the script and the real captured runs in [`runs/2026-12-24-web-search`](runs/2026-12-24-web-search/tokenlat-recipes_v4_P4_run_record_20261224.md).

---

## What this repo is for

If you are installing your first TokenLat key — or you already call the API and keep hitting a small, strange error — these recipes are for you.

Each recipe is:

- **small** — one idea, one runnable file;
- **tested on the real API** — we tell you what we ran and what came back;
- **honest about limits** — no SLA promises, no "production ready" claims.

## What you need

- Node.js 18+ (this repo uses the built-in `fetch`, so there is no `npm install`).
- A TokenLat API key (`sk-…`). Create one in the TokenLat console.
- We use the TokenLat API base `https://apicn.tokenlat.com/v1` (the `/v1` is required). Override it with `TOKENLAT_BASE_URL` if your endpoint differs.

> Keys stay in your environment. Do not commit them. See `.env.example`.

## Recipe 01 — Built-in `web_search` on the Responses API

**What it solves:** your question needs fresh public information and citations, without you running a separate search tool.

**One run:**

```bash
export TOKENLAT_API_KEY="sk-..."        # replace with your TokenLat API key
node examples/web-search.mjs "What is an AI API gateway and what are its typical capabilities?"
```

Optional flags: `--model <id>` (or set `TOKENLAT_MODEL`), `--max 1500` (max output tokens), `--json` (raw response).

**How it works (one sentence):** send a normal `POST /responses` request with `tools: [{ type: "web_search" }]`; the model may call the search tool on the server. The response then contains `web_search_call` items and a `message` whose `annotations` include `url_citation`s.

> Two counters, not one: `web_search_items` = how many `web_search_call` items appear in `output[]`; `usage.tool_usage.web_search` = server-side search usage. **One item may bundle several queries** (joined with `;`), so these numbers can differ. The script prints both separately.

The minimal request body (the whole recipe is built around this):

```json
{
  "model": "TokenLat-deepseek-v4.1-Flash-1214-特惠版",
  "input": "your question",
  "tools": [{ "type": "web_search" }],
  "max_output_tokens": 1200
}
```

**What we observed** in one real run (2026-12-24, model as above, `--max 2000`):

| field | value |
|---|---|
| question | *What is an AI API gateway and what are its typical capabilities?* |
| `status` | `completed` |
| `web_search_call` items | **2** |
| server-side search usage (`usage.tool_usage.web_search`) | **6** |
| unique sources returned | **7** `url_citation`s |
| total tokens | 12,286 (`input 10,679` / `output 1,607`) |

> Search counts are not fixed: in a separate clean run with `--max 2000`, the response had **1** `web_search_call` item and `tool_usage.web_search = 2`; with `--max 1200` some answers came back `incomplete` (`max_output_tokens`) yet still had text + sources. Treat the table as one observation, not a quota.

![Animated terminal demo of the web_search recipe](assets/demo.gif)

> *Illustrative terminal rendering* generated from the published v4 run record (`8e661c5`; see [runs/2026-12-24-web-search](runs/2026-12-24-web-search/tokenlat-recipes_v4_P4_run_record_20261224.md)) — **not a screen recording**. Search counts and usage vary per run; the record includes all three runs.

A short excerpt of the answer (the rest is in the response JSON):

> An **AI API gateway** (also called an **AI gateway** or **LLM gateway**) is a proxy/control layer that sits between your applications (or agents) and AI model providers. Instead of every service holding its own provider SDK, keys, retry logic and logging, they send all model calls to one endpoint…

Some of the cited sources from that run: [Apache APISIX AI Gateway](https://apisix.apache.org/ai-gateway/), [Alibaba Cloud AI Gateway](https://www.aliyun.com/product/aigw), [Kong: AI Gateway vs direct LLM integration](https://konghq.com/blog/engineering/ai-gateway-vs-direct-llm-api-integration).

> **Pick a model that your key can use.** Model ids and access vary by account; `--model` (or `TOKENLAT_MODEL`) overrides the default. We do not claim every account has the model in the table.

### Three things to notice (the gotchas)

1. **`tools` is a request, not a guarantee.** The model decides whether to search. In our own runs, some questions were answered from the model's own knowledge with **0** `web_search_call` items. Check the response, not just that you passed the tool.
2. **`status` can be `incomplete`.** If `max_output_tokens` is too small the answer may be cut off (e.g. `incomplete_details.reason = "max_output_tokens"`). Give it enough room; in your app, handle non-`completed` statuses instead of assuming the text is whole.
3. **Read the `message` parts, not a single field.** In this API shape the answer sits in `output[]` → items of type `message` → `content[]` → `output_text`; citations arrive as `url_citation` annotations. The script above prints a compact summary. Use `--json` to see the raw response for your own parsing.

### Boundaries — what this recipe does *not* claim

- It is not an official SDK or API reference. For request fields, limits and billing, see [docs.tokenlat.com](https://docs.tokenlat.com/).
- It does not verify the truth of web answers or sources. A citation is a lead, not a guarantee.
- It does not promise a fixed price or context window: usage depends on the model and query. Check the TokenLat console for your account.
- TokenLat and LatCraft are products of their owners; this repo is a community practice log.

## Recipe 02 — Chat completions with function calls (tools)

**What it does:** shows the full two-round loop for a local function tool. Round 1 asks the chat model a question and offers one tool, `get_recipe`. When the model responds with `finish_reason: "tool_calls"`, the script executes the **local** lookup itself, appends the assistant tool-call message + a `tool` result message, and makes round 2. The model never runs code on your machine.

```bash
node examples/function-call.mjs "Use the get_recipe tool to look up recipe id web-search, then tell me which file to run and the command."
```

No key? See the real captured two-round run in [`runs/2026-12-28-function-call/function_call_stdout.txt`](runs/2026-12-28-function-call/function_call_stdout.txt) and the no-key JSON transcript in [`runs/2026-12-28-function-call/function_call_raw_transcript.json`](runs/2026-12-28-function-call/function_call_raw_transcript.json).

### What the real run showed

- Round 1 returned `finish_reason: "tool_calls"` with `get_recipe({"id":"web-search"})`; the script dispatched the local tool; round 2 answered with `examples/web-search.mjs` and its run command.
- The returned `model` field was `deepseek-v4-1-flash-economy-261214` for our default request; treat model ids as account/route-dependent. `--model` or `TOKENLAT_MODEL` overrides the request; a 403 usually means that key/account lacks access.
- `max_tokens` (default 600) applies **per round**; keep enough room for tool-call arguments and final text. The script stops after 4 rounds to avoid an unbounded tool loop.

### Boundaries — what this recipe does *not* claim

- TokenLat returns a **request** to call a tool; the client must validate the tool name/arguments, enforce permissions, and decide whether to execute. Our `get_recipe` is a deterministic local map with no network or secrets.
- We do not claim every model supports tools, nor that it always chooses the tool. Check `finish_reason`, validate arguments, and handle unknown ids (`{"ok":false,...}`).
- No official SDK; community practice only. Do not put a real API key in source, logs or transcripts.

## Common errors (quick checks)

These are generic API checks, not an official troubleshooting guide.

| what you see | what to check first |
|---|---|
| `401` | Is `TOKENLAT_API_KEY` exported in the same shell? Send `Authorization: Bearer <key>`; check the key has not been revoked. |
| `403` | Does your key/account have access to the chosen model? Try `--model` with one your console shows. |
| `402` / balance error | Check balance/quota in the TokenLat console. |
| `404` on the URL | Use base `https://apicn.tokenlat.com/v1` **including `/v1`**, then `/responses`. |
| `429` / timeouts | You are sending too fast or the query is long; back off and retry later. |
| empty / no citations | The model may not have searched (see gotcha 1); ask a more freshness-dependent question or check `tools`. |
| cut-off answer | Raise `--max`; inspect `status` and `incomplete_details`. |

## Roadmap

- ~~Recipe 02 — chat completions with function calls (tools).~~ ✅ shipped 2026-12-28 (see Recipe 02 above).
- Recipe 03 — running a **LatCraft workflow** with a LatCraft PAT.
- Recipe 04 — a short **401/402/502 field guide** from real failures.

Follow along on the other side: [InfoQ](https://www.infoq.cn/profile/970A8E4AC21912/) · [Juejin](https://juejin.cn/user/155446557293188) · [dev.to](https://dev.to/tokenlat).

## More from this practice

- [latcraft-skill-cards](https://github.com/tt81086-star/latcraft-skill-cards) — six engineering-habit cards as a LatCraft knowledge base + agent; MIT, inspired by mattpocock/skills.
- [latcraft-skill-router](https://github.com/tt81086-star/latcraft-skill-router) — open agentic-web demo: browser-run Neuro SAN network + grounded read-only site action (Stage One check PASS, with caveats).
- [Li Sisi on GitHub](https://github.com/tt81086-star) — profile and other live notes.

## License

Code: [MIT](LICENSE). Docs and README text: CC BY 4.0. Third-party names and links remain the property of their owners.

*Personal practice, not TokenLat official. Community project · not an official TokenLat repo.*
