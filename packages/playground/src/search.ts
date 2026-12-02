import { NodeRuntime } from '@effect/platform-node';
import { cosineSimilarity, ModelsLayer, Reranker, RerankerLayer, topK } from '@legolas/core';
import { Effect, Layer } from 'effect';
import { EmbeddingModel } from 'effect/ai';
import { passages } from './passages.ts';

const CANDIDATES = 5;
const RESULTS = 3;

const questions = [
  'Kolikrát můžu opakovat zkoušku?',
  'How many times can I retake an exam?',
  'Kdy musím odevzdat bakalářku?',
  'Dostanu stipendium, když bydlím mimo Prahu?',
  'Jaké je počasí v Brně?', // off-topic on purpose
];

const program = Effect.gen(function* () {
  const embeddingModel = yield* EmbeddingModel.EmbeddingModel;
  const reranker = yield* Reranker;

  // Index: embed every passage once.
  const index = yield* embeddingModel.embedMany(passages).pipe(
    Effect.map((response) =>
      response.embeddings.map((embedding, i) => ({
        text: passages[i] as string,
        vector: embedding.vector,
      }))
    )
  );

  for (const question of questions) {
    // 1. Retrieve candidates by embedding similarity.
    const { vector } = yield* embeddingModel.embed(question);
    const candidates = topK(
      index,
      (passage) => cosineSimilarity(vector, passage.vector),
      CANDIDATES
    );

    // 2. Rerank the candidates and keep the best ones.
    const reranked = yield* reranker.rerank(
      question,
      candidates.map(({ item }) => item.text)
    );

    yield* Effect.log(
      `${question}\n  embedding:` +
        candidates.map(({ item, score }) => `\n    ${score.toFixed(3)}  ${item.text}`).join('') +
        `\n  reranked (${reranked.inputTokens ?? '?'} tokens):` +
        reranked.results
          .slice(0, RESULTS)
          .map(({ index, score }) => `\n    ${score.toFixed(3)}  ${candidates[index]?.item.text}`)
          .join('')
    );
  }
});

program.pipe(Effect.provide(Layer.mergeAll(ModelsLayer, RerankerLayer)), NodeRuntime.runMain);
