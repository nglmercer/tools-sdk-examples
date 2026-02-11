import openai

# Configure for LongCat API

openai.api_base = "https://api.longcat.chat/openai"
openai.api_key = "your-api-key"

response = openai.ChatCompletion.create(
model="LongCat-Flash-Chat",
messages=[
{"role": "user", "content": "Hello!"}
]
)
import anthropic

# Configure for LongCat API

client = anthropic.Anthropic(
api_key="Bearer your-api-key",
base_url="https://api.longcat.chat"
)
default_headers={
"Content-Type": "application/json",
"Authorization": "Bearer your-api-key",
}

message = client.messages.create(
model="LongCat-Flash-Chat",
max_tokens=150,
messages=[
{"role": "user", "content": "Hello, LongCat!"}
]
)

# OpenAI-style request

curl -X POST https://api.longcat.chat/openai/v1/chat/completions \
 -H "Authorization: Bearer your-api-key" \
 -H "Content-Type: application/json" \
 -d '{
"model": "LongCat-Flash-Chat",
"messages": [{"role": "user", "content": "Hello!"}],
"stream": false
}'

# Anthropic-style request

curl -X POST https://api.longcat.chat/anthropic/v1/messages \
 -H "Authorization: Bearer your-api-key" \
 -H "Content-Type: application/json" \
 -d '{
"model": "LongCat-Flash-Chat",
"max_tokens": 1000,
"messages": [{"role": "user", "content": "Hello!"}]
}'

# models

500 k quota diary

- LongCat-Flash-Chat
- LongCat-Flash-Thinking
- LongCat-Flash-Thinking-2601

50 M quota diary

- LongCat-Flash-Lite
