/** Cosine similarity of two vectors of the same length, from -1 to 1. */
export const cosineSimilarity = (
  vectorA: readonly number[],
  vectorB: readonly number[]
): number => {
  if (vectorA.length !== vectorB.length) {
    throw new RangeError(`Vectors have different lengths: ${vectorA.length} and ${vectorB.length}`);
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    const entryA = vectorA[i];
    const entryB = vectorB[i];

    if (entryA === undefined || entryB === undefined) {
      throw new EvalError(`Vector entries cannot be undefined: ${entryA} and ${entryB}`);
    }

    dot += entryA * entryB;
    normA += entryA * entryA;
    normB += entryB * entryB;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

export type ItemWithScore<T> = {
  readonly item: T;
  readonly score: number;
};

/** The `k` items with the highest score, best first. */
export const topK = <T>(
  items: readonly T[],
  scoreFn: (item: T) => number,
  k: number
): readonly ItemWithScore<T>[] =>
  items
    .map(
      (item) =>
        ({
          item,
          score: scoreFn(item),
        }) as const
    )
    .toSorted((entryA, entryB) => entryB.score - entryA.score)
    .slice(0, k);
