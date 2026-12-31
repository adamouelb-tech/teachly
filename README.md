# Teachly

Teachly is a Socratic tutoring app that helps students reason through problems with guiding questions and progressive hints instead of giving away the final answer.

## Requirements

- Node.js 20.9 or later
- An OpenAI-compatible Chat Completions API

## Configuration

Copy `.env.example` to `.env.local` and set these server-only variables:

```env
LLM_API_KEY=your-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=your-model-name
```

Never prefix the API key with `NEXT_PUBLIC_`.

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sessions are stored in your browser's local storage.

## Checks

```bash
npm run lint
npm run build
```
