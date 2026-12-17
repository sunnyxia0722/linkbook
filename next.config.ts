import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 添加空的turbopack配置来避免错误
  turbopack: {},
  // 注意: 不再引用 re2 等 C++ 原生模块, 避免 serverless 部署环境的安全拦截
};

export default nextConfig;
