# Qwen3-Reranker requires a prompt template

**Context:** Verifying the `/v1/rerank` endpoint on e-INFRA with the `qwen3-reranker-4b` model.

**Observations:**
- Query "Kolikrát můžu opakovat zkoušku?" ("How many times can I retake an exam?") and 3 documents (retake dates, cafeteria hours, course credit).
- Without the template: cafeteria 0.17, retake dates 0.10. The relevant document ranked lower.
- With the Qwen template (`<Instruct>`, `<Query>`, `<Document>`): retake dates 0.97, course credit 0.01.
- Token usage increased from 108 to 312.

**Conclusion:**
Qwen3-Reranker is an LLM that answers yes/no; without the template, the scores are practically random.
The formatting is specific to the model, not to reranking in general.

## Without the template ❌

**Request:**

```bash
curl https://llm.ai.e-infra.cz/v1/rerank \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <API_KEY>" \
  -d '{
    "model": "qwen3-reranker-4b",
    "query": "Kolikrát můžu opakovat zkoušku?",
    "documents": [
      "Student má právo na dva opravné termíny zkoušky.",
      "Menza je otevřena od 11 do 14 hodin.",
      "Zápočet uděluje vyučující předmětu."
    ],
    "top_n": 2
  }'
```

**Response:**

```json
{
  "id": "score-859913d57db5f33c",
  "results": [
    {
      "index": 1,
      "relevance_score": 0.16872602701187134,
      "document": {
        "text": "Menza je otevřena od 11 do 14 hodin."
      }
    },
    {
      "index": 0,
      "relevance_score": 0.10062655806541443,
      "document": {
        "text": "Student má právo na dva opravné termíny zkoušky."
      }
    }
  ],
  "meta": {
    "billed_units": { "total_tokens": 108 },
    "tokens": { "input_tokens": 108 }
  }
}
```

## With the template ✅

**Request:**

```bash
curl https://llm.ai.e-infra.cz/v1/rerank \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <API_KEY>" \
  -d '{
    "model": "qwen3-reranker-4b",
    "query": "<|im_start|>system\nJudge whether the Document meets the requirements based on the Query and the Instruct provided. Note that the answer can only be \"yes\" or \"no\".<|im_end|>\n<|im_start|>user\n<Instruct>: Given a question, retrieve relevant passages that answer the question\n<Query>: Kolikrát můžu opakovat zkoušku?\n",
    "documents": [
      "<Document>: Student má právo na dva opravné termíny zkoušky.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n",
      "<Document>: Menza je otevřena od 11 do 14 hodin.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n",
      "<Document>: Zápočet uděluje vyučující předmětu.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
    ],
    "top_n": 2
  }'
```

**Response:**

```json
{
  "id": "score-bf10d49f6f763cc7",
  "results": [
    {
      "index": 0,
      "relevance_score": 0.9718557596206665,
      "document": {
        "text": "<Document>: Student má právo na dva opravné termíny zkoušky.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
      }
    },
    {
      "index": 2,
      "relevance_score": 0.009885631501674652,
      "document": {
        "text": "<Document>: Zápočet uděluje vyučující předmětu.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
      }
    }
  ],
  "meta": {
    "billed_units": { "total_tokens": 312 },
    "tokens": { "input_tokens": 312 }
  }
}
```
