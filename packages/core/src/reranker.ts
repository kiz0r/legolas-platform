import { OpenAiClient } from '@effect/ai-openai-compat';
import { Config, Context, Data, Effect, Layer, Schema } from 'effect';
import { HttpClient, HttpClientRequest, HttpClientResponse } from 'effect/http';
import { OpenAiClientLayer } from './models.ts';

export type RerankResult = {
  /** Position of the document in the input list. */
  readonly index: number;
  readonly score: number;
};

export type RerankResponse = {
  /** Every input document, best first. */
  readonly results: readonly RerankResult[];
  readonly inputTokens: number | undefined;
};

export class RerankError extends Data.TaggedError('RerankError')<{
  readonly cause: unknown;
}> {}

/** Scores how well each document answers a query. */
export class Reranker extends Context.Service<
  Reranker,
  {
    readonly rerank: (
      query: string,
      documents: readonly string[]
    ) => Effect.Effect<RerankResponse, RerankError>;
  }
>()('@legolas/core/Reranker') {}

const DEFAULT_INSTRUCTION = 'Given a question, retrieve relevant passages that answer the question';

/**
 * Wraps a query and documents in the prompt Qwen3-Reranker was trained on.
 * Without it the scores are close to random (see docs/notes/2026-10-23-qwen3-reranker.md).
 */
export const formatQwen3 = (
  query: string,
  documents: readonly string[],
  instruction: string = DEFAULT_INSTRUCTION
) => ({
  query:
    '<|im_start|>system\nJudge whether the Document meets the requirements based on the Query ' +
    'and the Instruct provided. Note that the answer can only be "yes" or "no".<|im_end|>\n' +
    `<|im_start|>user\n<Instruct>: ${instruction}\n<Query>: ${query}\n`,
  documents: documents.map(
    (document) =>
      `<Document>: ${document}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`
  ),
});

const RerankResponseSchema = Schema.Struct({
  results: Schema.Array(Schema.Struct({ index: Schema.Number, relevance_score: Schema.Number })),
  meta: Schema.optional(
    Schema.Struct({
      tokens: Schema.optional(Schema.Struct({ input_tokens: Schema.optional(Schema.Number) })),
    })
  ),
});

/** Qwen3-Reranker behind the `/rerank` endpoint of an OpenAI-compatible API. */
export const makeQwen3Reranker = (client: HttpClient.HttpClient, model: string) => {
  const okClient = HttpClient.filterStatusOk(client);

  const rerank = (query: string, documents: readonly string[]) =>
    HttpClientRequest.post('/rerank').pipe(
      HttpClientRequest.bodyJson({ model, ...formatQwen3(query, documents) }),
      Effect.flatMap(okClient.execute),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(RerankResponseSchema)),
      Effect.map(
        (body): RerankResponse => ({
          results: body.results
            .map(({ index, relevance_score }) => ({ index, score: relevance_score }))
            .toSorted((a, b) => b.score - a.score),
          inputTokens: body.meta?.tokens?.input_tokens,
        })
      ),
      Effect.mapError((cause) => new RerankError({ cause }))
    );

  return Reranker.of({ rerank });
};

/** Reranker picked by `RERANK_MODEL`, sharing the client of {@link OpenAiClientLayer}. */
export const RerankerLayer = Layer.effect(
  Reranker,
  Effect.gen(function* () {
    const { client } = yield* OpenAiClient.OpenAiClient;
    const model = yield* Config.String('RERANK_MODEL').pipe(
      Config.withDefault('qwen3-reranker-4b')
    );
    return makeQwen3Reranker(client, model);
  })
).pipe(Layer.provide(OpenAiClientLayer));
