const { v4: uuid } = require('uuid');
const path = require('path');
const fs = require('fs');
const { parsePdf, ValidationError } = require('./pdfParser');
const { calculateEta, formatEta } = require('./eta');
const podcastStore = require('../utils/podcastStore');

const AUDIO_DIR = path.join(__dirname, '../../data/audio');
const SCRIPTS_DIR = path.join(__dirname, '../../data/scripts');
const UPLOADS_DIR = path.join(__dirname, '../../data/uploads');

// 确保目录存在
[AUDIO_DIR, SCRIPTS_DIR, UPLOADS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// 状态文本映射
const STATUS_TEXT = {
  pending: '等待处理',
  parsing: '正在解析 PDF',
  generating: '正在生成对话脚本',
  synthesizing: '正在合成语音',
  completed: '处理完成',
  failed: '处理失败'
};

class TaskQueue {
  constructor(maxConcurrent = 3) {
    this.tasks = new Map();
    this.running = 0;
    this.maxConcurrent = parseInt(process.env.MAX_CONCURRENT_TASKS) || maxConcurrent;
    this.queue = [];

    // LLM 和 TTS 服务（延迟加载）
    this.llm = null;
    this.tts = null;
  }

  /**
   * 初始化服务（延迟加载避免循环依赖）
   */
  async initServices() {
    if (!this.llm) {
      const llmModule = require('./llm');
      this.llm = llmModule.default || llmModule;
    }
    if (!this.tts) {
      const ttsModule = require('./tts');
      this.tts = ttsModule.default || ttsModule;
    }
  }

  /**
   * 创建任务
   */
  createTask(pdfPath, fileName) {
    const task = {
      id: uuid(),
      status: 'pending',
      fileName,
      pdfPath,
      createdAt: Date.now(),
      stageStartedAt: Date.now(),
      error: null
    };

    this.tasks.set(task.id, task);
    this.queue.push(task.id);
    this.processNext();

    return task.id;
  }

  /**
   * 获取任务状态（含 ETA）
   */
  getStatus(id) {
    const task = this.tasks.get(id);
    if (!task) return null;

    const etaSeconds = calculateEta(task);

    return {
      id: task.id,
      status: task.status,
      statusText: STATUS_TEXT[task.status] || task.status,
      fileName: task.fileName,
      etaSeconds,
      etaText: formatEta(etaSeconds),
      error: task.error
    };
  }

  /**
   * 处理下一个任务
   */
  async processNext() {
    if (this.running >= this.maxConcurrent || this.queue.length === 0) return;

    this.running++;
    const taskId = this.queue.shift();

    try {
      await this.processTask(taskId);
    } catch (error) {
      console.error(`任务 ${taskId} 失败:`, error);
      const errorMessage = error instanceof ValidationError
        ? error.message
        : '处理过程中发生错误，请重试';
      this.updateStatus(taskId, 'failed', errorMessage);
    } finally {
      this.running--;
      this.processNext();
    }
  }

  /**
   * 处理单个任务
   */
  async processTask(taskId) {
    const task = this.tasks.get(taskId);
    await this.initServices();

    // Stage 1: 解析 PDF（含页数/扫描版校验）
    this.updateStatus(taskId, 'parsing');
    console.log(`[${taskId}] 开始解析 PDF...`);
    const pdfData = await parsePdf(task.pdfPath);

    // Stage 2: 生成对话脚本
    this.updateStatus(taskId, 'generating');
    console.log(`[${taskId}] 使用 ${this.llm.getName()} 生成脚本...`);
    const script = await this.llm.generateScript(pdfData.text);

    // 保存脚本
    const scriptPath = path.join(SCRIPTS_DIR, `${taskId}.json`);
    fs.writeFileSync(scriptPath, JSON.stringify({
      raw: script.raw,
      dialogues: script.dialogues,
      generatedAt: Date.now()
    }, null, 2));

    // Stage 3: 合成语音
    this.updateStatus(taskId, 'synthesizing');
    console.log(`[${taskId}] 使用 ${this.tts.getName()} 合成音频...`);
    const audioPath = path.join(AUDIO_DIR, `${taskId}.mp3`);
    await this.tts.synthesize(script.dialogues, audioPath);

    // Stage 4: 保存元数据
    await podcastStore.addPodcast(
      taskId,
      task.fileName,
      script.raw,
      audioPath,
      scriptPath
    );

    // 完成
    this.updateStatus(taskId, 'completed');
    console.log(`[${taskId}] 处理完成`);
  }

  updateStatus(taskId, status, error = null) {
    const task = this.tasks.get(taskId);
    if (task) {
      task.status = status;
      task.stageStartedAt = Date.now();
      task.error = error;
    }
  }

  /**
   * 获取队列信息
   */
  getQueueInfo() {
    return {
      running: this.running,
      queued: this.queue.length,
      maxConcurrent: this.maxConcurrent
    };
  }
}

module.exports = new TaskQueue();
