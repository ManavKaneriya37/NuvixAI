const aiService = require("../services/ai.service");
const { createMemory } = require("../services/vector.service");
const Chat = require("../models/chat.model");

async function backgroundVectorGeneration(
  messageId,
  content,
  chatId,
  userId,
  { role = "user", vector } = {},
) {
  try {
    const vectors = vector || (await aiService.generateVector(content));
    
    await createMemory({
      vectors,
      messageId: messageId,
      metadata: {
        chat: String(chatId),
        user: String(userId),
        text: content,
        role,
        createdAt: new Date().toISOString(),
      },
    });
    
  } catch (error) {
    console.error(`✗ Background: Failed to generate vectors for ${messageId}:`, error.message);
    // Don't throw - this is non-critical for user experience
  }
}


async function backgroundUpdateChatActivity(chatId) {
  try {
    await Chat.findByIdAndUpdate(chatId, { lastActivity: new Date() }, { new: false });
  } catch (error) {
    console.error(`✗ Background: Failed to update chat activity:`, error.message);
  }
}

module.exports = {
  backgroundVectorGeneration,
  backgroundUpdateChatActivity,
};
