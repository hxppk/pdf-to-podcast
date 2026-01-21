// ========== 配置 ==========
const WINDOW_MS = 60 * 60 * 1000;  // 1 小时窗口
const MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 5;

// 存储结构: Map<ip, number[]> (时间戳数组)
const ipRequests = new Map();

// ========== 提示文案 ==========
const RATE_LIMIT_MESSAGE = '请求过于频繁，请 1 小时后再试';

/**
 * IP 频率限制中间件
 * 规则: 同一 IP 在 60 分钟内最多提交 5 个任务
 */
function rateLimiter(req, res, next) {
  const ip = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  const now = Date.now();

  // 1. 获取该 IP 的请求记录
  let requests = ipRequests.get(ip) || [];

  // 2. 清理过期记录（超过 1 小时的）
  requests = requests.filter(ts => now - ts < WINDOW_MS);

  // 3. 检查是否超过限制
  if (requests.length >= MAX_REQUESTS) {
    // 计算下次可用时间
    const oldestTs = requests[0];
    const retryAfterMs = oldestTs + WINDOW_MS - now;
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
    const retryAfterMinutes = Math.ceil(retryAfterSeconds / 60);

    // 记录日志
    console.warn(`[RateLimit] IP ${ip} 超过限制，已拒绝请求`);

    // 返回 429 状态码
    return res.status(429).json({
      error: RATE_LIMIT_MESSAGE,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds,
      retryAfterText: `请 ${retryAfterMinutes} 分钟后再试`,
      limit: MAX_REQUESTS,
      window: '1 小时'
    });
  }

  // 4. 记录本次请求
  requests.push(now);
  ipRequests.set(ip, requests);

  // 5. 继续处理
  next();
}

/**
 * 定期清理过期记录（避免内存泄漏）
 */
setInterval(() => {
  const now = Date.now();
  for (const [ip, requests] of ipRequests.entries()) {
    const valid = requests.filter(ts => now - ts < WINDOW_MS);
    if (valid.length === 0) {
      ipRequests.delete(ip);
    } else {
      ipRequests.set(ip, valid);
    }
  }
}, 10 * 60 * 1000); // 每 10 分钟清理一次

module.exports = rateLimiter;
