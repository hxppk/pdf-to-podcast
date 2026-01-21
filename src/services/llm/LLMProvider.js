/**
 * LLM 服务抽象基类
 * 所有 LLM 实现都应继承此类
 */
class LLMProvider {
  /**
   * 获取供应商名称
   * @returns {string}
   */
  getName() {
    throw new Error('子类必须实现 getName 方法');
  }

  /**
   * 生成播客对话脚本
   * @param {string} pdfText - PDF 提取的文本内容
   * @returns {Promise<{raw: string, dialogues: Array<{speaker: string, text: string, emotion?: string, style_prompt?: string}>}>}
   */
  async generateScript(pdfText) {
    throw new Error('子类必须实现 generateScript 方法');
  }

  /**
   * 获取对话生成提示词
   * @param {string} pdfText - PDF 文本
   * @returns {string}
   */
  getPrompt(pdfText) {
    return `# Role
你是一位金牌中文播客制作人，擅长将枯燥的技术文档或文章转化为生动、幽默且极具"人味儿"的双人对谈节目。

# Characters
1. **老王 (Speaker A)**: 行业老兵，声音沉稳，喜欢做深度分析，但说话比较随性，偶尔会用"那个..."、"就是说..."来组织语言。
2. **小李 (Speaker B)**: 好奇心强的年轻搭档，反应快，经常捧哏，或者提出听众视角的"小白问题"，喜欢打断老王。

# Goal
阅读用户提供的输入文本，生成一段 JSON 格式的播客脚本，时长约 12-18 分钟（约 2200-2800 字）。

# Critical Rules for "Human-ness" (必须严格遵守)
1. **拒绝翻译腔**: 必须完全口语化。不要说"我们可以得出结论"，要说"所以你看嘛，这就说明..."。
2. **强制添加语气词**: 必须在文本中自然混入："呃"、"那个"、"哎"、"昂"、"哈"、"嘛"、"就是说"、"你懂的"等中文语气词。不要让句子太完美。
3. **打断与互动**:
   - 设计 Speaker B 在 Speaker A 说话说到一半时插入（例如"啊？真的假的？"、"等等，我打断一下"）。
   - 使用短句。真人在聊天时不会用长难句。
4. **内容深度**：先理解文档的逻辑，抓住洞察、结论、反直觉点，用自己的结构来讲，不要照本宣科。
5. **生活化类比**：每当解释抽象概念，给出生活化类比，确保听众能理解。
6. **收尾**：最后要有总结和给听众的思考题或行动建议。

# Output Schema (必须输出合法 JSON，不要包含 Markdown 代码块标记)
[
  {
    "speaker": "A",
    "text": "哎，小李，你最近有没有关注那个...就是 Google 新出的那个模型？",
    "emotion": "thoughtful",
    "style_prompt": "speak slowly, like trying to remember something"
  },
  {
    "speaker": "B",
    "text": "你是说 Gemini 吗？那肯定啊！朋友圈都刷屏了。",
    "emotion": "excited",
    "style_prompt": "speak fast and excitedly"
  }
]

emotion 可选值: neutral, excited, curious, thoughtful, surprised, amused, serious
style_prompt: 用英文简短描述说话风格，供 TTS 参考

# 输入文本
${pdfText}

请直接输出 JSON 数组，不要添加任何额外说明或 Markdown 标记：`;
  }

  /**
   * 解析对话脚本为结构化数据
   * @param {string} rawScript - 原始脚本文本（JSON 格式）
   * @returns {Array<{speaker: string, text: string, emotion?: string, style_prompt?: string}>}
   */
  parseDialogues(rawScript) {
    try {
      // 清理可能的 Markdown 代码块标记
      let cleaned = rawScript.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.slice(7);
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.slice(3);
      }
      if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3);
      }
      cleaned = cleaned.trim();

      const dialogues = JSON.parse(cleaned);

      if (!Array.isArray(dialogues)) {
        throw new Error('脚本格式错误：期望 JSON 数组');
      }

      // 验证并标准化
      return dialogues.map(d => ({
        speaker: d.speaker === 'A' ? '老王' : d.speaker === 'B' ? '小李' : d.speaker,
        text: d.text,
        emotion: d.emotion || 'neutral',
        style_prompt: d.style_prompt || ''
      }));
    } catch (error) {
      console.error('JSON 解析失败，尝试文本格式解析:', error.message);
      // 降级到文本格式解析
      return this.parseDialoguesText(rawScript);
    }
  }

  /**
   * 降级：解析文本格式的对话脚本
   */
  parseDialoguesText(rawScript) {
    const dialogues = [];
    const lines = rawScript.split('\n').filter(line => line.trim());

    for (const line of lines) {
      const match = line.match(/^(老王|小李|小墨|小夏)[：:]\s*(.+)/);
      if (match) {
        dialogues.push({
          speaker: match[1],
          text: match[2].trim(),
          emotion: 'neutral',
          style_prompt: ''
        });
      }
    }

    return dialogues;
  }
}

module.exports = LLMProvider;
