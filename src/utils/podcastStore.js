const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

const DATA_DIR = path.join(__dirname, '../../data');
const DATA_FILE = path.join(DATA_DIR, 'podcasts.json');

// 确保数据目录存在
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * 读取播客列表
 */
function readPodcasts() {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    return [];
  }
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取播客列表失败:', error.message);
    return [];
  }
}

/**
 * 保存播客列表
 */
function savePodcasts(podcasts) {
  ensureDataDir();
  fs.writeFileSync(DATA_FILE, JSON.stringify(podcasts, null, 2));
}

/**
 * 获取音频时长（毫秒）
 * 使用 ffprobe 读取
 */
async function getAudioDuration(audioPath) {
  try {
    const { stdout } = await execAsync(
      `ffprobe -v error -show_entries format=duration -of csv=p=0 "${audioPath}"`
    );
    const seconds = parseFloat(stdout.trim());
    return Math.round(seconds * 1000);
  } catch (error) {
    console.error('获取音频时长失败:', error.message);
    return 0;
  }
}

/**
 * 获取文件大小（字节）
 */
function getFileSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch (error) {
    return 0;
  }
}

/**
 * 生成脚本摘要（前 200 字）
 * 去除说话人标签，压缩空白
 */
function generateScriptPreview(scriptText) {
  // 如果是 JSON 格式，提取文本
  if (typeof scriptText === 'string' && scriptText.trim().startsWith('[')) {
    try {
      const dialogues = JSON.parse(scriptText);
      if (Array.isArray(dialogues)) {
        scriptText = dialogues.map(d => d.text).join(' ');
      }
    } catch (e) {
      // 忽略解析错误，使用原始文本
    }
  }

  return scriptText
    .replace(/老王[:：]|小李[:：]|小墨[:：]|小夏[:：]|小明[:：]|小红[:：]|A[:：]|B[:：]/g, '')
    .replace(/\[.*?\]/g, '')                           // 去除非语言标记如 [笑]
    .replace(/\s+/g, ' ')                              // 压缩空白
    .trim()
    .substring(0, 200);                                // 取前 200 字
}

/**
 * 添加播客记录
 * @param {string} id - 任务 ID
 * @param {string} sourceFileName - 原始文件名
 * @param {string} scriptText - 脚本内容
 * @param {string} audioPath - 音频文件路径
 * @param {string} scriptPath - 脚本文件路径
 */
async function addPodcast(id, sourceFileName, scriptText, audioPath, scriptPath) {
  const podcasts = readPodcasts();

  // 生成元数据字段
  const durationMs = await getAudioDuration(audioPath);
  const fileSizeBytes = getFileSize(audioPath);
  const scriptPreview = generateScriptPreview(scriptText);

  const metadata = {
    id,
    sourceFileName,
    title: `${sourceFileName} 的音频概览`,
    generatedAt: Date.now(),
    status: 'completed',
    durationMs,
    fileSizeBytes,
    scriptPreview,
    audioPath: `data/audio/${id}.mp3`,
    scriptPath: `data/scripts/${id}.json`
  };

  podcasts.unshift(metadata); // 新的在前
  savePodcasts(podcasts);

  console.log(`播客元数据已保存: ${id}, 时长${Math.round(durationMs/1000)}秒, 大小${Math.round(fileSizeBytes/1024)}KB`);

  return metadata;
}

/**
 * 获取单个播客
 */
function getPodcast(id) {
  const podcasts = readPodcasts();
  return podcasts.find(p => p.id === id);
}

/**
 * 获取所有播客
 */
function getAllPodcasts() {
  return readPodcasts();
}

/**
 * 删除播客
 */
function deletePodcast(id) {
  const podcasts = readPodcasts();
  const index = podcasts.findIndex(p => p.id === id);
  if (index !== -1) {
    const podcast = podcasts[index];
    podcasts.splice(index, 1);
    savePodcasts(podcasts);

    // 删除关联文件
    try {
      const audioFile = path.join(__dirname, '../../', podcast.audioPath);
      const scriptFile = path.join(__dirname, '../../', podcast.scriptPath);
      if (fs.existsSync(audioFile)) fs.unlinkSync(audioFile);
      if (fs.existsSync(scriptFile)) fs.unlinkSync(scriptFile);
    } catch (e) {
      console.error('删除文件失败:', e.message);
    }

    return true;
  }
  return false;
}

module.exports = {
  addPodcast,
  getPodcast,
  getAllPodcasts,
  deletePodcast,
  getAudioDuration,
  generateScriptPreview
};
