const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(__dirname, '../../data/uploads');

// 确保上传目录存在
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// 配置
const MAX_FILE_SIZE_MB = parseInt(process.env.MAX_FILE_SIZE_MB) || 5;
const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024;

// Multer 存储配置
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '.pdf');
  }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
  // 检查 MIME 类型
  if (file.mimetype !== 'application/pdf') {
    cb(new Error('只支持 PDF 文件'), false);
    return;
  }

  // 检查扩展名
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext !== '.pdf') {
    cb(new Error('只支持 PDF 文件'), false);
    return;
  }

  cb(null, true);
};

// 创建 multer 实例
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE
  }
});

// 错误处理中间件
function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: `文件大小不能超过 ${MAX_FILE_SIZE_MB}MB`,
        code: 'FILE_TOO_LARGE'
      });
    }
    return res.status(400).json({
      error: err.message,
      code: 'UPLOAD_ERROR'
    });
  }

  if (err) {
    return res.status(400).json({
      error: err.message,
      code: 'VALIDATION_ERROR'
    });
  }

  next();
}

module.exports = { upload, handleUploadError };
