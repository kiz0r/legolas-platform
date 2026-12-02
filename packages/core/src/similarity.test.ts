import { describe, expect, it } from 'vitest';
import { cosineSimilarity, topK } from './similarity.ts';

describe('cosineSimilarity', () => {
  it('is 1 for vectors pointing the same way', () => {
    expect(cosineSimilarity([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
  });

  it('is 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it('is -1 for opposite vectors', () => {
    expect(cosineSimilarity([1, 2], [-1, -2])).toBeCloseTo(-1);
  });

  it('throws on vectors of different lengths', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(RangeError);
  });
});

describe('topK', () => {
  it('returns the k best items, best first', () => {
    const result = topK([3, 1, 4, 1, 5], (n) => n, 2);
    expect(result).toEqual([
      { item: 5, score: 5 },
      { item: 4, score: 4 },
    ]);
  });

  it('returns every item when k is larger than the list', () => {
    expect(topK(['a'], () => 0, 3)).toHaveLength(1);
  });
});
