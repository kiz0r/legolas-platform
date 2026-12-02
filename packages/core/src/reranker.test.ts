import { Effect } from 'effect';
import { HttpClient, HttpClientRequest, HttpClientResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { formatQwen3, makeQwen3Reranker } from './reranker.ts';

/** HTTP client that records the request and answers with `status` and `body`. */
const fakeClient = (status: number, body: unknown) => {
  const requests: { url: string; body: unknown }[] = [];
  const client = HttpClient.make((request, url) => {
    const raw =
      request.body._tag === 'Uint8Array' ? new TextDecoder().decode(request.body.body) : '';
    requests.push({ url: url.toString(), body: JSON.parse(raw) });
    return Effect.succeed(
      HttpClientResponse.fromWeb(request, new Response(JSON.stringify(body), { status }))
    );
  }).pipe(HttpClient.mapRequest(HttpClientRequest.prependUrl('https://llm.test/v1')));
  return { client, requests };
};

describe('formatQwen3', () => {
  it('puts the query and each document into the Qwen3 template', () => {
    const { query, documents } = formatQwen3('Kolikrát?', ['A', 'B']);
    expect(query).toContain('<Query>: Kolikrát?\n');
    expect(query).toContain('<Instruct>: Given a question');
    expect(documents).toHaveLength(2);
    expect(documents[0]).toMatch(/^<Document>: A<\|im_end\|>/);
  });
});

describe('makeQwen3Reranker', () => {
  it('sends the formatted request and returns results best first', async () => {
    const { client, requests } = fakeClient(200, {
      results: [
        { index: 1, relevance_score: 0.2 },
        { index: 0, relevance_score: 0.9 },
      ],
      meta: { tokens: { input_tokens: 312 } },
    });
    const reranker = makeQwen3Reranker(client, 'qwen3-reranker-4b');

    const response = await Effect.runPromise(reranker.rerank('Kolikrát?', ['A', 'B']));

    expect(response).toEqual({
      results: [
        { index: 0, score: 0.9 },
        { index: 1, score: 0.2 },
      ],
      inputTokens: 312,
    });
    expect(requests[0]?.url).toBe('https://llm.test/v1/rerank');
    expect(requests[0]?.body).toEqual({
      model: 'qwen3-reranker-4b',
      ...formatQwen3('Kolikrát?', ['A', 'B']),
    });
  });

  it('fails with RerankError on a non-OK status', async () => {
    const { client } = fakeClient(500, { error: 'boom' });
    const reranker = makeQwen3Reranker(client, 'qwen3-reranker-4b');

    const error = await Effect.runPromise(Effect.flip(reranker.rerank('q', ['d'])));

    expect(error._tag).toBe('RerankError');
  });
});
