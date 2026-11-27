const { Server } = require("socket.io");
const User = require("../models/user.model");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const aiService = require("../services/ai.service");
const messageModel = require("../models/message.model");
const Chat = require("../models/chat.model");
const { queryMemory } = require("../services/vector.service");
const { backgroundVectorGeneration, backgroundUpdateChatActivity } = require("../utils/backgroundTasks");
const { corsOriginValidator } = require("../config/cors");

const MAX_RETRIEVED_MEMORIES = 6;
const MEMORY_QUERY_TOP_K = 20;
const MIN_MEMORY_SCORE = 0.45;
const MAX_MEMORY_CONTEXT_CHARS = 6000;

function buildCrossChatMemory(matches, currentChatId) {
  const currentChat = String(currentChatId);
  const seen = new Set();
  const memories = [];
  let contextLength = 0;

  for (const match of matches) {
    const metadata = match.metadata || {};
    const text = typeof metadata.text === "string" ? metadata.text.trim() : "";
    const score = typeof match.score === "number" ? match.score : 0;

    // The active room is supplied as chronological history below. Long-term
    // memory is deliberately only for context from other chat rooms.
    if (
      !text ||
      metadata.chat === currentChat ||
      score < MIN_MEMORY_SCORE ||
      seen.has(text)
    ) {
      continue;
    }

    const speaker = metadata.role === "model" ? "Assistant" : "User";
    const entry = `${speaker}: ${text}`;

    if (contextLength + entry.length > MAX_MEMORY_CONTEXT_CHARS) break;

    seen.add(text);
    memories.push(entry);
    contextLength += entry.length;

    if (memories.length === MAX_RETRIEVED_MEMORIES) break;
  }

  return memories.join("\n\n");
}

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOriginValidator,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const cookies = cookie.parse(socket.handshake.headers.cookie || "");

    if (!cookies.token) {
      return next(new Error("Authentication error: No token provided"));
    }

    try {
      const decoded = jwt.verify(cookies.token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      socket.user = user;
      next();
    } catch (err) {
      console.log(err.message);
      return next(new Error("Authentication error: Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("ai-message", async (messagePayload) => {
      const { content, chat } = messagePayload;
      if (!content?.trim() || !chat) {
        return socket.emit("ai-error", { chat, message: "A chat and message are required." });
      }

      const ownsChat = await Chat.exists({ _id: chat, user: socket.user._id });
      if (!ownsChat) {
        return socket.emit("ai-error", { chat, message: "Chat not found." });
      }

      try {
        // Persist the turn first. The question embedding is intentionally awaited:
        // semantic retrieval cannot work with a placeholder or zero vector.
        const message = await messageModel.create({
          user: socket.user._id,
          chat,
          content: content.trim(),
          role: "user",
        });

        backgroundUpdateChatActivity(chat);

        const [queryVector, chronologicalChatHistory] = await Promise.all([
          aiService.generateVector(message.content).catch((error) => {
            console.error("Question embedding failed:", error.message);
            return null;
          }),
          messageModel
            .find({ chat })
            .select("role content")
            .sort({ createdAt: -1 })
            .limit(20)
            .lean()
            .then((messages) => messages.reverse()),
        ]);

        const memory = queryVector
          ? await queryMemory({
              queryVector,
              topK: MEMORY_QUERY_TOP_K,
              filter: { user: { $eq: String(socket.user._id) } },
            }).catch((error) => {
              console.error("Cross-chat memory retrieval failed:", error.message);
              return [];
            })
          : [];

        void backgroundVectorGeneration(
          message._id,
          message.content,
          chat,
          socket.user._id,
          { role: "user", ...(queryVector ? { vector: queryVector } : {}) },
        );

        // Build short-term memory (recent chat history)
        const stm = chronologicalChatHistory.map((item) => {
          return {
            role: item.role,
            parts: [{ text: item.content }],
          };
        });

        const memoryContext = buildCrossChatMemory(memory, chat);

        // Generate AI response
        const response = await aiService.generateResponse(stm, { memoryContext });

        // Save before emitting so a delivered response is always part of this
        // room's durable history and can become cross-room memory.
        const responseMessage = await messageModel.create({
          user: socket.user._id,
          chat,
          content: response,
          role: "model",
        });

        socket.emit("ai-response", { content: response, chat });

        void backgroundVectorGeneration(
          responseMessage._id,
          response,
          chat,
          socket.user._id,
          { role: "model" },
        );

      } catch (error) {
        console.error("Error processing AI message:", error.message);
        socket.emit("ai-error", { chat, message: "Unable to process your message. Please try again." });
      }
    });
  });
}

module.exports = initSocketServer;
