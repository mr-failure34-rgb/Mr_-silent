import config from './config.js';

class AIEngine {
  constructor() {
    this.model = config.localLlmModel;
    this.endpoint = config.localLlmEndpoint;
    this.conversationHistory = new Map();
  }

  async initialize() {
    console.log(`🤖 AI Engine initialized with ${this.model}`);
    return true;
  }

  async chat(userId, message) {
    try {
      // Initialize conversation history for user
      if (!this.conversationHistory.has(userId)) {
        this.conversationHistory.set(userId, []);
      }

      const history = this.conversationHistory.get(userId);
      history.push({ role: 'user', content: message });

      // Try to call local LLM
      const response = await this.callLocalLLM(message, history);

      history.push({ role: 'assistant', content: response });

      // Keep only last 20 messages
      if (history.length > 40) {
        history.splice(0, 20);
      }

      return response;
    } catch (error) {
      console.error('AI Chat Error:', error);
      return this.generateFallbackResponse(message);
    }
  }

  async callLocalLLM(message, history) {
    try {
      // Format conversation for local LLM
      const prompt = this.formatPrompt(message, history);

      const response = await fetch(`${this.endpoint}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt: prompt,
          temperature: 0.7,
          top_p: 0.9,
          stream: false,
          num_predict: 256,
        }),
        timeout: 30000,
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const data = await response.json();
      return data.response || data.text || 'No response from AI';
    } catch (error) {
      console.warn('⚠️ Local LLM unavailable, using fallback');
      return null;
    }
  }

  formatPrompt(message, history) {
    let prompt = 'You are a helpful AI assistant.\n\n';

    // Add recent history
    const recentHistory = history.slice(-6); // Last 3 exchanges
    for (const msg of recentHistory) {
      if (msg.role === 'user') {
        prompt += `User: ${msg.content}\n`;
      } else {
        prompt += `Assistant: ${msg.content}\n`;
      }
    }

    prompt += `User: ${message}\nAssistant:`;
    return prompt;
  }

  generateFallbackResponse(message) {
    // Fallback responses when local LLM is unavailable
    const responses = {
      'hello': 'Hello! I\'m the Godmode AI Assistant. How can I help you today?',
      'hi': 'Hi there! What can I do for you?',
      'help': 'I can help with:\n- Managing tasks\n- Answering questions\n- Organizing files\n- Analyzing data\n\nWhat would you like?',
      'task': 'I can help you create and manage tasks. Just tell me what you need!',
      'file': 'I can help you organize and manage files. What would you like to do?',
      'default': `I understand you said: "${message}"\n\nTo use AI features, please:\n1. Install Ollama from https://ollama.ai\n2. Run: ollama pull llama2 && ollama serve\n3. Update .env with LOCAL_LLM_ENDPOINT\n\nFor now, I can help with tasks, files, and other features!`
    };

    const lowerMessage = message.toLowerCase();
    for (const [key, value] of Object.entries(responses)) {
      if (key !== 'default' && lowerMessage.includes(key)) {
        return value;
      }
    }

    return responses.default;
  }

  async analyzeText(text) {
    // Simple analysis without AI
    return {
      length: text.length,
      words: text.split(/\s+/).length,
      sentences: text.split(/[.!?]+/).length,
      sentiment: this.detectSentiment(text),
    };
  }

  detectSentiment(text) {
    const positive = ['good', 'great', 'excellent', 'amazing', 'happy', 'love', 'awesome'];
    const negative = ['bad', 'terrible', 'awful', 'hate', 'sad', 'angry', 'worst'];

    const lowerText = text.toLowerCase();
    let positiveCount = 0;
    let negativeCount = 0;

    positive.forEach(word => {
      positiveCount += (lowerText.match(new RegExp(word, 'g')) || []).length;
    });

    negative.forEach(word => {
      negativeCount += (lowerText.match(new RegExp(word, 'g')) || []).length;
    });

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  clearHistory(userId) {
    this.conversationHistory.delete(userId);
  }

  getAllHistory(userId) {
    return this.conversationHistory.get(userId) || [];
  }
}

export default new AIEngine();
