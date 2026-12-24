# tokenlat-recipes · P4 post-publish run record

- **Repository:** https://github.com/tt81086-star/tokenlat-recipes
- **Published commit used for these runs:** `8e661c550c2a4e0604197a1a69bcb2f9f1a35cc7`
- **Release version in pipeline:** v4
- **README sha256:** `05E6D86F0BB6E427727E12C4BBDF6C1EC4CEA4C146D23375A3BEA5C5870DDDC7`
- **examples/web-search.mjs sha256:** `CCDF5923C1B9563BCE4263808728CFC1C22F426E7751FD9C75E36F28030FDDBF`
- **Run environment:** Windows; Node `v24.14.0`; working tree clean at the published commit above; API base `https://apicn.tokenlat.com/v1`.
- **Run date:** 2026-12-24 (Beijing time), after the public repository was live.
- **How to reproduce:** export your own `TOKENLAT_API_KEY`, run the commands below from the published commit. The key is read from the environment only; it is never written to this record.

## Run A — standard summary, search was used

Command:

```bash
node examples/web-search.mjs "What is an AI API gateway and what are its typical capabilities?" --max 2000
```

Observed: exit `0`; `status: completed · web_search_items: 1`; `usage: 5622 tokens · tool_usage: {"web_search":3}`; 3 cited sources (Volcengine docs, LangSmith LLM gateway, Alibaba Cloud AI Gateway overview).
Raw stdout: `20261224_tokenlat-recipes_published_stdout.txt` (5965 bytes; SHA-256 `340810A9DF19496F898FEA2939DBE6296B5E34B865544CDA0D96B12F657117D6`).

## Run B — same question with `--json`, model chose not to search

Command:

```bash
node examples/web-search.mjs "What is an AI API gateway and what are its typical capabilities?" --max 2000 --json
```

Observed: exit `0`; `status: completed`; `web_search_items: 0`; no `tool_usage.web_search`; 5012 chars of answer; total tokens 2217.
This is the gotcha in the README: passing `tools` is a request, not a guarantee. Raw JSON: `20261224_tokenlat-recipes_published_raw.json` (8704 bytes; SHA-256 `91A5E6B8CA9770232DABD415C8543F7A7C401D0F590C6CC7ECDBDC6C0FFF5B5F`).

## Run C — freshness question with `--json`, built-in web_search used

Command:

```bash
node examples/web-search.mjs "What is the latest stable Node.js LTS version as of December 2026 and what are its main features?" --max 2000 --json
```

Observed: exit `0`; `status: completed`; `web_search_items: 1`; `usage: 7132 tokens · tool_usage: {"web_search":3}`; 4 unique `url_citation` URLs (nodejs.org release notes); 2180 chars of answer text.
Raw JSON: `20261224_tokenlat-recipes_published_raw_websearch.json` (20719 bytes; SHA-256 `810900BA8165E2665D119217E05F9A81DD8F1C5B3D8FD9CC47E6E28900821013`).
Cited URLs (from `url_citation` annotations): https://nodejs.org/en/blog/release/v26.0.0?ref=dailydev · https://nodejs.org/en/blog/release/v26.15.1 · https://nodejs.org/en/about/previous-releases?ref=itsfoss.com · https://nodejs.org/uk/blog/release/v26.15.0/

## What this record is / is not

- It is a real run of the **published commit** with the public script; outputs were captured from the script's stdout.
- It is not a promise that every question triggers a search, or that answer text is correct; verify sources.
- It is not a demo asset (no hero/GIF). Those come later (P5), based on this record.
- This P4 record commit only adds `runs/` documentation; the published code at `8e661c5` was not modified.
