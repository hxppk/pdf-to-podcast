const { GoogleGenerativeAI } = require('@google/generative-ai');
const LLMProvider = require('./LLMProvider');

/**
 * Gemini LLM 实现
 */
class GeminiLLM extends LLMProvider {
  constructor() {
    super();
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY 环境变量未设置');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  }

  getName() {
    return 'Gemini';
  }

  async generateScript(pdfText) {
    const prompt = this.getPrompt(pdfText);

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const rawScript = response.text();

      // 解析对话
      const dialogues = this.parseDialogues(rawScript);

      if (dialogues.length === 0) {
        throw new Error('生成的脚本格式不正确，无法解析对话');
      }

      console.log(`脚本生成成功: ${dialogues.length} 段对话`);

      return {
        raw: rawScript,
        dialogues
      };
    } catch (error) {
      console.error('Gemini 脚本生成失败:', error);
      throw new Error(`对话脚本生成失败: ${error.message}`);
    }
  }
}

module.exports = GeminiLLM;
