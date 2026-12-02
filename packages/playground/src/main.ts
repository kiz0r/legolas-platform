import { NodeRuntime } from '@effect/platform-node';
import { ModelsLayer } from '@legolas/core';
import { Duration, Effect, Layer, Schema } from 'effect';
import { EmbeddingModel, LanguageModel, Tool, Toolkit } from 'effect/ai';

const formatMs = (duration: Duration.Duration) => `${Math.round(Duration.toMillis(duration))} ms`;

// A fake search tool, just to see how the model calls tools.
const Search = Tool.make('search', {
  description: 'Search the study regulations',
  parameters: Schema.Struct({ query: Schema.String }),
  success: Schema.String,
});

const SearchToolkit = Toolkit.make(Search);

const SearchToolkitLayer = SearchToolkit.toLayer({
  search: ({ query }) =>
    Effect.succeed(`Student má právo na dva opravné termíny zkoušky. (query: ${query})`),
});

const program = Effect.gen(function* () {
  // 1. Ask an LLM a question
  const [chatTime, chat] = yield* Effect.timed(
    LanguageModel.generateText({ prompt: 'Odpověz jednou větou: co je ČVUT?' })
  );
  yield* Effect.log(`Chat (${formatMs(chatTime)}): ${chat.text}`);
  yield* Effect.log(`Usage: ${JSON.stringify(chat.usage)}`);

  // 2. Let the LLM call a tool
  const [toolTime, withTool] = yield* Effect.timed(
    LanguageModel.generateText({
      prompt: 'Kolikrát můžu opakovat zkoušku? Použij nástroj search.',
      toolkit: SearchToolkit,
    })
  );
  yield* Effect.log(
    `Tool calls (${formatMs(toolTime)}):` +
      withTool.toolCalls
        .map((call) => `\n  - ${call.name}(${JSON.stringify(call.params)})`)
        .join('')
  );

  // 3. Turn texts into embeddings
  const texts = ['Podmínky ukončení studia', 'Conditions for terminating studies'];
  const embeddingModel = yield* EmbeddingModel.EmbeddingModel;
  const [embedTime, embedded] = yield* Effect.timed(embeddingModel.embedMany(texts));
  yield* Effect.log(
    `Embeddings (${formatMs(embedTime)}):` +
      embedded.embeddings
        .map((embedding, index) => `\n  - "${texts[index]}": ${embedding.vector.length} dimensions`)
        .join('')
  );
});

program.pipe(Effect.provide(Layer.mergeAll(ModelsLayer, SearchToolkitLayer)), NodeRuntime.runMain);
