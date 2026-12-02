import { OpenAiClient, OpenAiEmbeddingModel, OpenAiLanguageModel } from '@effect/ai-openai-compat';
import { Config, Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';

/** OpenAI-compatible client for `LLM_BASE_URL`, authenticated with `LLM_API_KEY`. */
export const OpenAiClientLayer = OpenAiClient.layerConfig({
  apiUrl: Config.String('LLM_BASE_URL'),
  apiKey: Config.Redacted('LLM_API_KEY'),
}).pipe(Layer.provide(FetchHttpClient.layer));

const FALLBACK_MODELS = {
  CHAT: 'deepseek-v4.1-flash',
  EMBEDDING: 'qwen3-embedding-4b',
} as const;

/** Chat and embedding models, picked by `CHAT_MODEL` and `EMBEDDING_MODEL`. */
export const ModelsLayer = Layer.unwrap(
  Effect.gen(function* () {
    const chatModel = yield* Config.String('CHAT_MODEL').pipe(
      Config.withDefault(FALLBACK_MODELS.CHAT)
    );
    const embeddingModel = yield* Config.String('EMBEDDING_MODEL').pipe(
      Config.withDefault(FALLBACK_MODELS.EMBEDDING)
    );
    return Layer.mergeAll(
      OpenAiLanguageModel.layer({ model: chatModel }),
      OpenAiEmbeddingModel.layer({ model: embeddingModel })
    );
  })
).pipe(Layer.provide(OpenAiClientLayer));
