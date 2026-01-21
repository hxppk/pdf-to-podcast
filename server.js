require('dotenv').config();

// 配置全局代理（支持 Node.js 原生 fetch）
if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;

  // 为 @google/generative-ai 配置代理
  process.env.GLOBAL_AGENT_HTTP_PROXY = proxyUrl;
  process.env.GLOBAL_AGENT_HTTPS_PROXY = proxyUrl;
  require('global-agent/bootstrap');

  // 为 Node.js 原生 fetch（@google/genai）配置代理
  const { ProxyAgent, setGlobalDispatcher } = require('undici');
  setGlobalDispatcher(new ProxyAgent(proxyUrl));

  console.log('代理已启用:', proxyUrl);
}

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const uploadRoutes = require('./src/routes/upload');
const statusRoutes = require('./src/routes/status');
const podcastRoutes = require('./src/routes/podcast');

const app = express();
const PORT = process.env.PORT || 3000;

// 确保数据目录存在
const dataDirs = ['data', 'data/uploads', 'data/scripts', 'data/audio'];
dataDirs.forEach(dir => {
  const dirPath = path.join(__dirname, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API 路由
app.use('/api/upload', uploadRoutes);
app.use('/api/status', statusRoutes);
app.use('/api/podcasts', podcastRoutes);
app.use('/api/podcast', podcastRoutes);

// 音频文件路由
app.get('/audio/:id', (req, res) => {
  const { id } = req.params;
  const audioPath = path.join(__dirname, 'data/audio', `${id}.mp3`);

  if (!fs.existsSync(audioPath)) {
    return res.status(404).json({
      error: '音频文件不存在',
      code: 'AUDIO_NOT_FOUND'
    });
  }

  const stat = fs.statSync(audioPath);

  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Accept-Ranges', 'bytes');

  // 支持 Range 请求
  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunkSize = end - start + 1;

    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
    res.setHeader('Content-Length', chunkSize);

    const stream = fs.createReadStream(audioPath, { start, end });
    stream.pipe(res);
  } else {
    const stream = fs.createReadStream(audioPath);
    stream.pipe(res);
  }
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({
    error: '服务器内部错误',
    code: 'INTERNAL_ERROR'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`PDF to Podcast 服务已启动: http://localhost:${PORT}`);
});
