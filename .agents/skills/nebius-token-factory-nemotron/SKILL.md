---
name: nebius-token-factory-nemotron
description: >-
  Use this skill when writing, modifying, or debugging inference calls, streaming
  reasoning extraction, multimodal image payloads, or tool-calling loops against
  Nebius Token Factory with NVIDIA Nemotron models.
---

# Nebius Token Factory — NVIDIA Nemotron Integration Skill

## Endpoint & Authentication
- Always connect directly using the official `openai` SDK (no third-party routers).
- Base URL: `process.env.NEBIUS_BASE_URL || "https://api.tokenfactory.nebius.com/v1"`
- API Key: `process.env.NEBIUS_API_KEY` (never expose to client bundles or API responses).

## NVIDIA Nemotron 3-Tier Model IDs
| Tier | Env Var | Default Model ID | Params (Total / Active) | Role |
| :--- | :--- | :--- | :--- | :--- |
| Stage 1 | `NEBIUS_MODEL_LIGHTNING` | `nvidia/Nemotron-3.5-Lightning` | 30B / 3B | Fast BOM & regulatory clause structuring (JSON) |
| Stage 2 | `NEBIUS_MODEL_VL` | `nvidia/Nemotron-3.5-Super-VL` | 120B / 12B | Multimodal blueprint inspection, thinking mode, native tool calling |
| Stage 3 | `NEBIUS_MODEL_ULTRA` | `nvidia/Nemotron-3-Ultra-550b-a55b` | 550B / 55B | Critical compliance arbitration & Engineering Revision Order |

## Enabling Chain-of-Thought Thinking Mode
Pass `chat_template_kwargs` inside the request body alongside `max_tokens` (TypeScript OpenAI SDK allows extra properties via typed spread or `as unknown as OpenAI.Chat.ChatCompletionCreateParamsStreaming`):

```ts
const payload = {
  model: "nvidia/Nemotron-3.5-Super-VL",
  messages,
  tools: ENGINEERING_TOOL_DEFINITIONS,
  temperature: 0.2,
  top_p: 0.95,
  max_tokens: 8192,
  stream: true,
  stream_options: { include_usage: true },
  chat_template_kwargs: { enable_thinking: true },
  reasoning_budget: 6144,
};
```

## Parsing Streamed `reasoning_content` & `tool_calls`
- Extract `(delta as { reasoning_content?: string }).reasoning_content` separately from `delta.content`.
- Accumulate streamed `delta.tool_calls` by `index` (each chunk appends `id`, `function.name`, and `function.arguments` fragments).
- When `finish_reason === "tool_calls"` or accumulated tool calls are non-empty:
  1. Append the assistant message with `tool_calls` to `messages`.
  2. Execute each tool deterministically via `executeEngineeringTool(name, parsedArgs)`.
  3. Append `{ role: "tool", tool_call_id, content: JSON.stringify(result) }`.
  4. Loop (cap at 4 turns to protect credits and latency).

## Multimodal Image Payload Format
Send overview + highest-edge-density tile PNGs as base64 data URLs:
```ts
{
  type: "image_url",
  image_url: { url: tile.dataUrl } // data:image/png;base64,...
}
```
Include normalized coordinate labels (`[x, y, w, h]`) in text right before each tile so Nemotron can map tile-local observations back to global blueprint coordinates.

## Verification
1. Verify `NEBIUS_API_KEY` presence via `GET /api/status` (returns boolean only).
2. Confirm `/api/audit/stream` rejects `mode: "live"` cleanly when no key is set.
3. Run `npm test` to validate SSE contract and tool-calling JSON schema parity.
