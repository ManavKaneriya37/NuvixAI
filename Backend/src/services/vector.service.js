const { Pinecone } = require("@pinecone-database/pinecone");

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

const NuvixAI = pc.Index(process.env.PINECONE_INDEX_NAME || "nuvixai");

async function createMemory({ vectors, messageId, metadata }) {
  if (!Array.isArray(vectors) || vectors.length === 0) {
    throw new Error(
      "Cannot create memory without a non-empty embedding vector.",
    );
  }

  await NuvixAI.upsert({
    records: [
      {
        id: String(messageId),
        values: vectors,
        metadata,
      },
    ],
  });
}

async function queryMemory({ queryVector, topK = 5, filter }) {
  if (!Array.isArray(queryVector) || queryVector.length === 0) {
    throw new Error("Cannot query memory without a non-empty embedding vector.");
  }

  const data = await NuvixAI.query({
    vector: queryVector,
    topK,
    filter,
    includeMetadata: true,
  });

  return data.matches || [];
}

async function deleteMemoriesForChat({ chatId, userId }) {
  await NuvixAI.deleteMany({
    filter: {
      chat: { $eq: String(chatId) },
      user: { $eq: String(userId) },
    },
  });
}

async function pingPinecone() {
  try {
    const startedAt = Date.now();
    await NuvixAI.describeIndexStats();
    return {
      status: "up",
      latencyMs: Date.now() - startedAt,
      message: "OK",
    };
  } catch (error) {
    return {
      status: "down",
      latencyMs: null,
      message: error.message || "Pinecone ping failed",
    };
  }
}

module.exports = {
  createMemory,
  queryMemory,
  deleteMemoriesForChat,
  pingPinecone,
};
