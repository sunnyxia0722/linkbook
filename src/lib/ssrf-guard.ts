/**
 * SSRF (Server-Side Request Forgery) 防护模块
 *
 * 用于服务端抓取用户提供的任意 URL 前的安全校验：
 * 1. 仅允许 http/https 协议
 * 2. 禁止内网 IP / 保留地址（127.x、10.x、172.16.x、192.168.x、169.254.x 等）
 * 3. 禁止 localhost、*.local、*.internal 等本地主机名
 * 4. DNS 解析后校验真实 IP，防止 DNS rebinding 绕过
 */

import { lookup } from "dns/promises";

export interface SsrfCheckResult {
  safe: boolean;
  reason?: string;
  resolvedIp?: string;
}

/** 判断 IPv4 地址是否属于内网/保留地址段 */
function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true; // 非法IP视为不安全

  const [a, b] = parts;

  // 0.0.0.0/8 本网络
  if (a === 0) return true;
  // 10.0.0.0/8 私有
  if (a === 10) return true;
  // 100.64.0.0/10 运营商级 NAT
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 回环
  if (a === 127) return true;
  // 169.254.0.0/16 链路本地（云元数据 169.254.169.254 在此段）
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 私有
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 IETF 协议分配
  if (a === 192 && b === 0) return true;
  // 192.168.0.0/16 私有
  if (a === 192 && b === 168) return true;
  // 224.0.0.0/4 组播及以上（含 240.0.0.0/4 保留）
  if (a >= 224) return true;

  return false;
}

/** 判断 IPv6 地址是否属于内网/保留地址段 */
function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  // ::1 回环
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
  // :: 未指定
  if (normalized === "::") return true;
  // fc00::/7 ULA（fc00 - fdff）
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  // fe80::/10 链路本地（fe80 - febf）
  if (/^fe[89ab]/.test(normalized)) return true;
  // IPv4 映射地址 ::ffff:x.x.x.x
  const v4Mapped = normalized.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Mapped) return isPrivateIPv4(v4Mapped[1]);

  return false;
}

/** 判断主机名是否为本地主机名 */
function isLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".lan") ||
    h === "metadata.google.internal" ||
    // 纯 IP 形式的主机名（如 127.0.0.1）交给后续 IP 检查
    false
  );
}

/** 判断任意 IP 字符串是否为内网/保留地址 */
export function isPrivateIp(ip: string): boolean {
  if (ip.includes(":")) return isPrivateIPv6(ip);
  return isPrivateIPv4(ip);
}

/**
 * SSRF 安全校验：校验目标 URL 是否允许服务端抓取
 *
 * @param rawUrl 用户提供的 URL
 * @param resolveDns 是否进行 DNS 解析校验真实 IP（默认 true，强烈推荐）
 */
export async function assertSafeUrl(
  rawUrl: string,
  resolveDns = true
): Promise<SsrfCheckResult> {
  // 1. URL 合法性 + 协议白名单
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { safe: false, reason: "URL 格式非法" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { safe: false, reason: `不允许的协议: ${url.protocol}（仅支持 http/https）` };
  }

  const hostname = url.hostname;
  if (!hostname) {
    return { safe: false, reason: "URL 缺少主机名" };
  }

  // 2. 本地主机名黑名单
  if (isLocalHostname(hostname)) {
    return { safe: false, reason: `禁止访问本地主机名: ${hostname}` };
  }

  // 3. 若主机名本身是 IP，直接校验
  const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4Pattern.test(hostname) || hostname.includes(":")) {
    if (isPrivateIp(hostname)) {
      return { safe: false, reason: `禁止访问内网/保留 IP: ${hostname}` };
    }
    return { safe: true, resolvedIp: hostname };
  }

  // 4. DNS 解析校验真实 IP（防 DNS rebinding）
  if (resolveDns) {
    try {
      const { address } = await lookup(hostname);
      if (isPrivateIp(address)) {
        return {
          safe: false,
          reason: `域名 ${hostname} 解析到内网/保留 IP: ${address}`,
          resolvedIp: address,
        };
      }
      return { safe: true, resolvedIp: address };
    } catch (error) {
      return {
        safe: false,
        reason: `DNS 解析失败: ${(error as Error).message}`,
      };
    }
  }

  return { safe: true };
}

/**
 * 带 SSRF 防护的安全 fetch 封装
 * - 抓取前校验目标 URL
 * - 重定向时逐个校验跳转目标（防止 302 跳转到内网）
 * - 限制响应体大小，防止内存耗尽
 */
export async function safeFetch(
  rawUrl: string,
  options: RequestInit & { maxRedirects?: number; maxBodyBytes?: number } = {}
): Promise<Response> {
  const { maxRedirects = 3, maxBodyBytes = 2 * 1024 * 1024, ...fetchOptions } = options;

  let currentUrl = rawUrl;

  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount++) {
    // 每次请求前都校验（包括重定向后的目标）
    const check = await assertSafeUrl(currentUrl);
    if (!check.safe) {
      throw new Error(`SSRF 拦截: ${check.reason}`);
    }

    const response = await fetch(currentUrl, {
      ...fetchOptions,
      redirect: "manual", // 手动处理重定向以便逐个校验
    });

    // 处理重定向
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("重定向缺少 Location 头");
      // 相对路径转绝对路径
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    // 限制响应体大小
    const contentLength = parseInt(response.headers.get("content-length") || "0", 10);
    if (contentLength > maxBodyBytes) {
      throw new Error(`响应体过大: ${contentLength} 字节（上限 ${maxBodyBytes}）`);
    }

    return response;
  }

  throw new Error(`重定向次数过多（超过 ${maxRedirects} 次）`);
}
