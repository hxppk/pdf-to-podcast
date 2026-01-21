const express = require('express');
const router = express.Router();
const { upload, handleUploadError } = require('../middleware/fileValidator');
const rateLimiter = require('../middleware/rateLimiter');
const queue = require('../services/queue');

/**
 * POST /api/upload
 * 上传 PDF 文件
 */
router.post('/',
  rateLimiter,
  upload.single('file'),
  handleUploadError,
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: '请上传 PDF 文件',
        code: 'NO_FILE'
      });
    }

    // 修复中文文件名编码（Multer 使用 Latin-1 解码）
    const fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');

    // 创建处理任务
    const taskId = queue.createTask(req.file.path, fileName);

    res.json({
      success: true,
      taskId,
      fileName,
      message: '文件上传成功，开始处理'
    });
  }
);

module.exports = router;
