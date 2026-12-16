
# NEILTzy AI 2027

**NEILTzy** is a personal AI platform designed to act as its central intelligence, orchestrator, and decision authority.

## Core Architecture

NEILTzy Core remains the central control layer. External AI providers operate as delegated execution engines.

Supported providers:
- Google Gemini
- OpenAI
- Cloudflare Workers AI

## Main Features

- AI chat interface
- Multi-provider AI engine
- AI orchestration
- User authentication
- User-approved memory storage
- Cloudflare D1 database
- Security and request validation

## Technology Stack

- JavaScript (ES Modules)
- Cloudflare Workers
- Cloudflare D1
- Cloudflare Workers AI
- Google Gemini API
- OpenAI API
- HTML and CSS

## Project Structure

```text
neiltzy-ai-2027/
├── database/
│   └── schema.sql
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── src/
│   ├── ai/
│   ├── api/
│   ├── core/
│   └── middleware/
├── worker.js
├── wrangler.jsonc
└── package.json
```

## Security

API keys must be stored as secure environment secrets. Never commit API keys, passwords, or private tokens to this repository.

## Development Status

This project is under active development. Features and integrations must be tested before production deployment.

## Project Principle

NEILTzy Core retains final decision authority. External AI providers assist with execution, while NEILTzy validates and coordinates their results.
