### 1. Módulos de SDK / AI Tools (Node)

- Usa un SDK para definir tus **tools / funciones**:
  - `ai-sdk` (Vercel): perfecto si usas Next.js o herramientas muy orientadas a interfaces/agentes. [ai-sdk](https://ai-sdk.dev)
  - `@openai/openai` + `@openai/openai-agents-js`: si prefieres el ecosistema OpenAI (tools / function‑calling estándar). [mygom](https://mygom.tech/articles/how-to-build-ai-agents-with-openai-in-nodejs-2025-tutorial)
  - Opcional: `langchain`/`langgraph` o `llamaindex`, si quieres más flexibilidad multi‑modelo y multi‑provider. [probeai](https://probeai.dev/use-cases/nodejs-sdk)

- Ideal: un **framework ligero de agentes** (multi‑agent, workflows con “callbacks”) donde tus tools se registren como funciones/métodos. [github](https://github.com/openai/openai-agents-js)

---

### 2. Módulos de testing (Node, 2025–2026)

- **Runner de tests**:
  - `Vitest` (recomendado): rápido, nativo ESM, muy usado para librerías y SDKs. [github](https://github.com/vitest-dev/vitest)
  - `Jest` (segunda opción): para proyectos legacy o equipos que ya lo usaban. [vitest](https://vitest.dev/guide/comparisons.html)

- **Estrategia típica para testear tools**:
  - **Mock del LLM / SDK**: hacer que los llamados al LLM devuelvan un `tool_call` simulado (y no inyectar GPU/credenciales en tests). [okareo](https://okareo.com/blog/posts/function-calling-unit-testing)
  - **Test de schema del tool**: verificar que el nombre, parámetros y tipos del tool coinciden con la firma de la función (NLP/LLM → JS). [promptingguide](https://www.promptingguide.ai/applications/function_calling)
  - **Test de ejecución**: comprobar que tu “dispatch de tools”:
    - llama a la función correcta cuando el LLM manda `tool_calls`,
    - pasa bien los argumentos,
    - y devuelve el resultado de vuelta al flujo del agente. [xata](https://xata.io/blog/llm-evals-with-vercel-ai-and-vitest)

---

### 3. Lo que deberías tener en tu repo ahora

- En `package.json`:
  - SDK de AI (`ai-sdk`, `openai`, o similar).
  - Vitest (o Jest) como runner.
  - Prisma/Zod para schema de parámetros de tools si quieres estrictedad tipo‑segura. [linkedin](https://www.linkedin.com/pulse/revolutionizing-javascript-testing-ai-assisted-test-driven-srikanth-r-1e2ce)

- En la estructura:
  - Carpeta `src/tools/` con cada tool como función limpia (`getUserById`, `searchDocs`, etc.).
  - Carpeta `tests/tools/` con tests que:
    - mockean el LLM,
    - simulan `tool_calls`,
    - asertan que se llama al tool apropiado y con los datos correctos. [martinfowler](https://martinfowler.com/articles/function-call-LLM.html)
