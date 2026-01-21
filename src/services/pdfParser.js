const pdfParse = require('pdf-parse');
const fs = require('fs');

// 配置常量
const MAX_PAGES = 50;
const MIN_TEXT_LENGTH = 500;        // 总文本最少字数
const MIN_TEXT_DENSITY = 50;        // 每页最少字数

/**
 * PDF 校验错误
 */
class ValidationError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

/**
 * 解析 PDF 文件
 * @param {string} filePath - PDF 文件路径
 * @returns {Promise<{text: string, pageCount: number, textLength: number, density: number}>}
 * @throws {ValidationError} 页数超限或扫描版 PDF
 */
async function parsePdf(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);

  // ========== 1. 页数检测 ==========
  // 优先使用 numpages，失败则用分页符估算
  const pageCount = data.numpages || data.text.split('\f').length || 1;

  if (pageCount > MAX_PAGES) {
    throw new ValidationError(
      `PDF 页数不能超过 ${MAX_PAGES} 页，当前 ${pageCount} 页`,
      'PAGE_LIMIT_EXCEEDED'
    );
  }

  // ========== 2. 扫描版识别 ==========
  // 去除空白后计算有效文本长度
  const cleanText = data.text.replace(/\s+/g, ' ').trim();
  const textLength = cleanText.replace(/\s/g, '').length;
  const density = textLength / pageCount;

  if (textLength < MIN_TEXT_LENGTH) {
    throw new ValidationError(
      '无法提取文本内容，请上传文字版 PDF',
      'SCAN_PDF_DETECTED'
    );
  }

  if (density < MIN_TEXT_DENSITY) {
    throw new ValidationError(
      '无法提取文本内容，请上传文字版 PDF',
      'LOW_TEXT_DENSITY'
    );
  }

  // 记录日志便于后续分析
  console.log(`PDF解析成功: ${pageCount}页, ${textLength}字, 密度${density.toFixed(1)}字/页`);

  return {
    text: cleanText,
    pageCount,
    textLength,
    density
  };
}

module.exports = { parsePdf, ValidationError };
