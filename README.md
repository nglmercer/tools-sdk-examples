# AI SDK Tools

A modular AI-powered toolkit with tools, providers, and utilities. Supports multiple AI providers including LongCat API (free tier available).

## Features

- **Tool System**: Modular tool architecture with registry and dispatcher
- **Multiple Providers**: Support for OpenAI-compatible APIs including LongCat
- **Workflow Automation**: Autonomous workflow examples for comment processing
- **TypeScript Support**: Full TypeScript support with Zod validation
- **Free API Testing**: LongCat API with generous free quotas

## Providers

### LongCat API (Free Tier Available)

The SDK includes native support for the LongCat API, an OpenAI-compatible service with free daily quotas.

**Base URL**: `https://api.longcat.chat/openai`

**Available Models**:

| Model                         | Quota    | Description        |
| ----------------------------- | -------- | ------------------ |
| `LongCat-Flash-Chat`          | 500k/day | Fast chat model    |
| `LongCat-Flash-Thinking`      | 500k/day | Reasoning model    |
| `LongCat-Flash-Thinking-2601` | 500k/day | Enhanced reasoning |
| `LongCat-Flash-Lite`          | 50M/day  | Lightweight model  |

**Configuration**:

```typescript
import { createLongCat, LongCatModels } from "ai-sdk-tools";

const longcat = createLongCat({
  apiKey: process.env.api_key,
  baseURL: "https://api.longcat.chat/openai",
  model: LongCatModels.FLASH_CHAT,
});
```

**Environment Variables**:

```bash
# .env
api_key=your-longcat-api-key
api_base=https://api.longcat.chat/openai
model=LongCat-Flash-Chat
```

## Installation

```bash
bun install
```

## Usage

### Basic Tool Usage

```typescript
import { createDispatcher } from "ai-sdk-tools";

const dispatcher = await createDispatcher();

// Use tools
const result = await dispatcher.dispatch({
  toolName: "classification",
  parameters: {
    text: "Hello world",
    categories: ["greeting", "statement"],
  },
});
```

### Using LongCat Provider

```typescript
import { createLongCat, LongCatModels } from "ai-sdk-tools";
import { generateText } from "ai";

const longcat = createLongCat({
  apiKey: process.env.api_key,
  model: LongCatModels.FLASH_CHAT,
});

const result = await generateText({
  model: longcat.model(),
  messages: [{ role: "user", content: "Hello!" }],
});
```

### LongCat API Checker

Test API connectivity and model availability:

```bash
# Run the API checker
bun run tests/integration/longcat-api-checker.ts
```

The checker will:

- Validate your API key
- Test all available models
- Report latency and availability
- Generate a comprehensive test report

### Autonomous Workflow Example

The SDK includes a complete autonomous workflow example that demonstrates:

1. **Tool-based Analysis**: Using custom tools for sentiment and priority analysis
2. **AI-Powered Analysis**: Using LongCat for intelligent analysis

```bash
# Run the basic workflow
bun run example:workflow

# Run with LongCat AI
bun run examples/autonomous-workflow/longcat-workflow.ts
```

#### Using LongCat Workflow

```typescript
import {
  runLongCatWorkflow,
  LongCatWorkflow,
  LongCatModels,
} from "ai-sdk-tools";

// Simple usage
await runLongCatWorkflow({
  apiKey: process.env.api_key,
  model: LongCatModels.FLASH_CHAT,
});

// Advanced usage with custom configuration
const workflow = new LongCatWorkflow({
  apiKey: process.env.api_key,
  model: LongCatModels.FLASH_THINKING,
  maxTokens: 500,
  temperature: 0.7,
});

const result = await workflow.run();
console.log(result.summary);
```

#### Workflow Features

- **AI-Powered Sentiment Analysis**: Uses LongCat for nuanced sentiment detection
- **Intelligent Priority Scoring**: AI-based priority assessment
- **Smart Classification**: Automatic categorization of content
- **Response Generation**: Automatic responses for high-priority items

## Testing

```bash
# Run all tests
bun test

# Run unit tests
bun run test:unit

# Run integration tests
bun run test:integration

# Run LongCat API checker
bun run tests/integration/longcat-api-checker.ts

# Run LongCat integration tests
bun run tests/integration/longcat.test.ts
```

## Available Tools

### Core Tools

- `language-detection`: Detect language of text
- `classification`: Classify text into categories
- `selection`: Select items from various data types
- `conversational`: Handle conversational responses

### Workflow Tools

- `sentiment-analysis`: Analyze sentiment (keyword-based)
- `priority-scorer`: Score priority (keyword-based)

### AI-Powered Tools (LongCat)

- `ai-sentiment-analysis`: AI-powered sentiment analysis
- `ai-priority-scorer`: AI-powered priority scoring
- `ai-classification`: AI-powered text classification

## API Reference

### createLongCat(config?)

Creates a LongCat provider instance.

```typescript
const longcat = createLongCat({
  apiKey?: string;      // API key (default: process.env.api_key)
  baseURL?: string;     // Base URL (default: https://api.longcat.chat/openai)
  model?: string;       // Default model (default: LongCat-Flash-Chat)
});
```

### LongCatModels

Available model constants:

```typescript
LongCatModels.FLASH_CHAT; // 'LongCat-Flash-Chat'
LongCatModels.FLASH_THINKING; // 'LongCat-Flash-Thinking'
LongCatModels.FLASH_THINKING_2601; // 'LongCat-Flash-Thinking-2601'
LongCatModels.FLASH_LITE; // 'LongCat-Flash-Lite'
```

### LongCatWorkflow

AI-powered workflow class:

```typescript
const workflow = new LongCatWorkflow({
  apiKey?: string;
  baseURL?: string;
  model?: LongCatModel;
  maxTokens?: number;     // default: 500
  temperature?: number;   // default: 0.7
});

// Run the workflow
const result = await workflow.run(comments?);

// Analyze a single comment
const analysis = await workflow.analyzeComment(comment);

// Generate a response
const response = await workflow.generateResponse(comment, analysis);
```

### LongCatChecker

API testing utility:

```typescript
import { LongCatChecker } from "ai-sdk-tools";

const checker = new LongCatChecker({ apiKey: process.env.api_key });

// Validate API key
const validation = await checker.validateApiKey();

// Check model availability
const availability = await checker.checkModelAvailability();

// Generate full report
const report = await checker.generateReport();
```

## Scripts

| Script                     | Description             |
| -------------------------- | ----------------------- |
| `bun run dev`              | Run demo                |
| `bun run example:workflow` | Run autonomous workflow |
| `bun test`                 | Run all tests           |
| `bun run test:integration` | Run integration tests   |
| `bun run test:unit`        | Run unit tests          |

## Project Structure

```
├── src/
│   ├── index.ts              # Main entry point
│   ├── core/                 # Core exports
│   ├── providers/
│   │   └── longcat.ts        # LongCat provider
│   ├── tools/                # Built-in tools
│   ├── types/                # TypeScript types
│   └── utils/                # Utilities
├── examples/
│   └── autonomous-workflow/  # Workflow example
│       ├── index.ts          # Main exports
│       ├── workflow.ts       # Basic workflow
│       ├── longcat-workflow.ts # AI-powered workflow
│       ├── tools.ts          # Custom tools
│       └── types.ts          # Workflow types
├── tests/
│   ├── integration/
│   │   ├── longcat.test.ts       # LongCat tests
│   │   └── longcat-api-checker.ts # API checker
│   └── tools/                # Tool tests
└── model/
    └── longcat.md            # LongCat API docs
```

## License

MIT
