# PDF to Podcast

将 PDF 文档转换为双人对话播客音频的 Web 应用。

## 功能特点

- **PDF 解析**：自动提取 PDF 文本内容
- **AI 脚本生成**：使用 Gemini 将文档转换为生动的双人对话脚本
- **多角色语音合成**：使用 Gemini 2.5 Flash TTS 原生多角色功能，一次 API 调用生成完整音频
- **任务队列**：支持并发处理多个转换任务
- **播客管理**：查看历史记录、播放和下载生成的播客

## 技术栈

- **后端**：Node.js + Express
- **前端**：原生 HTML/CSS/JavaScript
- **AI 服务**：Google Gemini API
  - LLM：Gemini 2.5 Flash（脚本生成）
  - TTS：Gemini 2.5 Flash Preview TTS（语音合成）
- **音频处理**：FFmpeg

## 快速开始

### 环境要求

- Node.js 18+
- FFmpeg
- Google Gemini API Key

### 安装

```bash
# 克隆仓库
git clone https://github.com/hxppk/pdf-to-podcast.git
cd pdf-to-podcast

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入你的 GEMINI_API_KEY
```

### 运行

```bash
npm start
```

访问 http://localhost:3000

## 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `GEMINI_API_KEY` | Google Gemini API 密钥 | 必填 |
| `PORT` | 服务端口 | 3000 |
| `MAX_CONCURRENT_TASKS` | 最大并发任务数 | 3 |
| `HTTPS_PROXY` | HTTP 代理地址 | 可选 |

## 项目结构

```
pdf-to-podcast/
├── server.js                 # 入口文件
├── public/                   # 前端静态文件
│   ├── index.html
│   ├── script.js
│   └── style.css
├── src/
│   ├── middleware/           # 中间件
│   │   ├── fileValidator.js  # 文件上传验证
│   │   └── rateLimiter.js    # 速率限制
│   ├── routes/               # API 路由
│   │   ├── upload.js         # 上传接口
│   │   ├── status.js         # 状态查询
│   │   └── podcast.js        # 播客管理
│   ├── services/             # 核心服务
│   │   ├── pdfParser.js      # PDF 解析
│   │   ├── queue.js          # 任务队列
│   │   ├── eta.js            # 时间估算
│   │   ├── llm/              # LLM 服务
│   │   │   └── GeminiLLM.js
│   │   └── tts/              # TTS 服务
│   │       └── GeminiTTS.js
│   └── utils/
│       └── podcastStore.js   # 播客存储
└── data/                     # 数据目录
    ├── uploads/              # 上传的 PDF
    ├── scripts/              # 生成的脚本
    ├── audio/                # 生成的音频
    └── podcasts.json         # 播客元数据
```

## API 接口

### 上传 PDF
```
POST /api/upload
Content-Type: multipart/form-data
Body: file=<PDF文件>

Response: { taskId, fileName, message }
```

### 查询任务状态
```
GET /api/status/:taskId

Response: { id, status, statusText, etaSeconds, etaText }
```

### 获取播客列表
```
GET /api/podcasts

Response: [{ id, title, durationMs, fileSizeBytes, ... }]
```

### 获取播客详情
```
GET /api/podcasts/:id

Response: { id, title, audioPath, scriptPath, ... }
```

### 删除播客
```
DELETE /api/podcasts/:id
```

## 声音配置

默认使用两个角色进行对话：

| 角色 | 声音 | 说明 |
|------|------|------|
| 老王 | Charon | 男声，沉稳 |
| 小李 | Aoede | 女声，活泼 |

## 部署

### Docker

```bash
docker build -t pdf-to-podcast .
docker run -p 3000:3000 -e GEMINI_API_KEY=your_key pdf-to-podcast
```

### Zeabur / Render

项目包含 `zeabur.json` 和 `render.yaml` 配置文件，可直接部署到对应平台。

## License

MIT
