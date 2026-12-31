/**
 * MiniMax 文本模型客户端
 *
 * 设计要点（对应 2026-11-02「微信管线 AI 空转」事故教训）：
 *   1. 绝不静默兜底 —— 失败必须 throw，由路由层显式标注 is_fallback 并告警
 *   2. max_tokens 默认 16000 —— MiniMax-M3 的 reasoning_tokens 实测约 850，
 *      思考块会吃掉配额，8000 会导致长回答中途截断
 *   3. finish_reason === 'length' 直接判失败 —— 截断的回答不能放行
 *   4. 模型 ID 从 env 读（MINIMAX_MODEL），不硬编码 —— 模型下线是定时炸弹
 */

// ⚠️ 必须在模块加载时读取，而不是函数内读取：
//    services/ai.js 可能被独立脚本（不经 server.js）引入，
//    那种情况 dotenv 不会执行 → env 为空。
//    所以这里主动加载 backend/.env（幂等，server.js 已加载则忽略）。
import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const __envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(__envPath)) {
  for (const raw of fs.readFileSync(__envPath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

const MINIMAX_BASE = process.env.MINIMAX_BASE_URL || 'https://api.minimaxi.com/v1';
const MODEL = process.env.MINIMAX_MODEL || 'MiniMax-M3';
const API_KEY = process.env.MINIMAX_API_KEY || '';

export class AiError extends Error {
  constructor(message, { kind = 'unknown', status = 0, raw = null } = {}) {
    super(message);
    this.name = 'AiError';
    this.kind = kind;          // network / auth / rate_limit / truncated / upstream / config
    this.status = status;
    this.raw = raw;
  }
}

/**
 * 调用 MiniMax 对话补全
 * @param {Array<{role:string, content:string}>} messages
 * @param {object} opts { temperature, maxTokens, timeoutMs, model }
 * @returns {Promise<{content:string, model:string, finishReason:string, usage:object, elapsedMs:number}>}
 */
export async function chatCompletion(messages, opts = {}) {
  if (!API_KEY) {
    throw new AiError('MINIMAX_API_KEY 未配置', { kind: 'config' });
  }

  const model = opts.model || MODEL;
  const maxTokens = opts.maxTokens ?? 16000;
  const timeoutMs = opts.timeoutMs ?? 180000;
  const temperature = opts.temperature ?? 0.7;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();

  let res, payload;
  try {
    res = await fetch(`${MINIMAX_BASE}/text/chatcompletion_v2`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      throw new AiError(`MiniMax 请求超时（${timeoutMs}ms）`, { kind: 'network' });
    }
    throw new AiError(`MiniMax 网络异常：${e.message}`, { kind: 'network' });
  }
  clearTimeout(timer);

  const elapsedMs = Date.now() - started;

  let body;
  try {
    body = await res.json();
  } catch {
    throw new AiError(`MiniMax 返回非 JSON（HTTP ${res.status}）`, { kind: 'upstream', status: res.status });
  }

  if (!res.ok) {
    const msg = body?.base_resp?.status_msg || `HTTP ${res.status}`;
    let kind = 'upstream';
    if (res.status === 401 || res.status === 403) kind = 'auth';
    else if (res.status === 429) kind = 'rate_limit';
    else if (res.status >= 500) kind = 'upstream';
    throw new AiError(`MiniMax 调用失败：${msg}`, { kind, status: res.status, raw: body });
  }

  // base_resp 非 0 也是失败（例如模型下线会返回 1004）
  if (body?.base_resp && body.base_resp.status_code !== 0) {
    throw new AiError(
      `MiniMax 业务错误 ${body.base_resp.status_code}：${body.base_resp.status_msg || '未知'}`,
      { kind: 'upstream', status: res.status, raw: body }
    );
  }

  const choice = body?.choices?.[0];
  const finishReason = choice?.finish_reason || '';
  let content = choice?.message?.content || '';

  // 剥掉 <think> 思考块
  content = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

  // 截断判定：finish_reason=length 直接失败，不放行半截回答
  if (finishReason === 'length') {
    throw new AiError(
      `MiniMax 输出被截断（max_tokens=${maxTokens} 不够，reasoning_tokens 占用约 850）`,
      { kind: 'truncated', raw: body }
    );
  }

  if (!content) {
    throw new AiError('MiniMax 返回空内容', { kind: 'upstream', raw: body });
  }

  return {
    content,
    model,
    finishReason,
    usage: body?.usage || {},
    elapsedMs,
  };
}

export const AI_MODEL = MODEL;
// ⚠️ 动态判断而非模块加载时快照：env 可能在 import 之后才被写入
export function isAiConfigured() { return Boolean(process.env.MINIMAX_API_KEY); }
