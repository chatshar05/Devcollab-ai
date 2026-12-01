const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;

// Stay below Gemini's 30,000-token/minute free-tier limit.
const TOKEN_BUDGET_PER_MINUTE = 24000;
const WINDOW_MS = 60 * 1000;
const MAX_RETRIES = 3;

// Tracks estimated token usage across embedding requests.
const requestHistory = [];

let aiClient;

async function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  if (!aiClient) {
    const { GoogleGenAI } = await import("@google/genai");

    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  return aiClient;
}

function estimateTokens(texts) {
  // Conservative estimate for source code.
  return Math.ceil(
    texts.reduce((total, text) => total + text.length, 0) / 3
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForTokenBudget(tokens) {
  if (tokens > TOKEN_BUDGET_PER_MINUTE) {
    throw new Error(
      "Embedding batch is too large for the Gemini free-tier token budget. Reduce chunk size."
    );
  }

  while (true) {
    const now = Date.now();

    while (
      requestHistory.length &&
      now - requestHistory[0].time >= WINDOW_MS
    ) {
      requestHistory.shift();
    }

    const usedTokens = requestHistory.reduce(
      (total, entry) => total + entry.tokens,
      0
    );

    if (usedTokens + tokens <= TOKEN_BUDGET_PER_MINUTE) {
      requestHistory.push({ time: now, tokens });
      return;
    }

    const waitTime = Math.max(
      1000,
      WINDOW_MS - (now - requestHistory[0].time) + 1000
    );

    console.log(
      `Gemini embedding budget reached. Waiting ${Math.ceil(waitTime / 1000)} seconds...`
    );

    await sleep(waitTime);
  }
}

function getRetryDelay(error) {
  const message = String(error?.message || "");

  const match = message.match(/retry in ([\d.]+)s/i);

  if (match) {
    return Math.ceil(Number(match[1]) * 1000) + 1000;
  }

  return 60000;
}

async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  const ai = await getAIClient();
  const estimatedTokens = estimateTokens(texts);

  await waitForTokenBudget(estimatedTokens);

  let response;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      response = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: texts,
        config: {
          taskType: "RETRIEVAL_DOCUMENT",
          outputDimensionality: EMBEDDING_DIMENSIONS,
        },
      });

      break;
    } catch (error) {
      const isRateLimit =
        error?.status === 429 ||
        String(error?.message || "").includes("429") ||
        String(error?.message || "").includes("RESOURCE_EXHAUSTED");

      if (!isRateLimit || attempt === MAX_RETRIES) {
        throw error;
      }

      const delay = getRetryDelay(error);

      console.log(
        `Gemini rate limit reached. Retry ${attempt}/${MAX_RETRIES} in ${Math.ceil(delay / 1000)} seconds.`
      );

      await sleep(delay);
    }
  }

  const embeddings = response.embeddings.map(
    (item) => item.values
  );

  if (
    embeddings.length !== texts.length ||
    embeddings.some(
      (vector) => vector.length !== EMBEDDING_DIMENSIONS
    )
  ) {
    throw new Error("Invalid embedding response dimensions");
  }

  return embeddings;
}

async function generateQueryEmbedding(question) {
  if (!question || typeof question !== "string") {
    throw new Error("A valid search question is required");
  }

  const ai = await getAIClient();

  const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: question,
    config: {
      taskType: "RETRIEVAL_QUERY",
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  const embedding = response.embeddings?.[0]?.values;

  if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error("Invalid query embedding dimensions");
  }

  return embedding;
}

module.exports = {
  generateEmbeddings,
  generateQueryEmbedding,
  EMBEDDING_DIMENSIONS,
};