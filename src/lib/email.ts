/**
 * 邮件发送服务（合规多渠道版）
 *
 * 按优先级依次尝试：
 * 1. Resend（推荐）- HTTPS API 发信，serverless 环境友好，免费额度 3000封/月
 *    配置：RESEND_API_KEY + EMAIL_FROM
 * 2. 通用 SMTP - 支持阿里云邮件推送、腾讯企业邮、SendGrid SMTP 等合规服务
 *    配置：SMTP_HOST + SMTP_PORT + SMTP_USER + SMTP_PASS + EMAIL_FROM
 *
 * 未配置任何渠道时抛出错误，由调用方兜底处理
 */

interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

// ===== 渠道1：Resend（HTTPS API，推荐） =====

async function sendViaResend(options: MailOptions): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend 发信失败: ${response.status} ${errorText}`);
  }

  console.log(`[Email] Resend 发信成功 -> ${options.to}`);
  return true;
}

// ===== 渠道2：通用 SMTP（合规邮件服务商） =====

async function sendViaSmtp(options: MailOptions): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM;
  if (!host || !user || !pass || !from) return false;

  // 动态导入，未配置 SMTP 时不加载 nodemailer
  const nodemailer = (await import("nodemailer")).default;

  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 用 SSL，587/25 用 STARTTLS
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  console.log(`[Email] SMTP(${host}) 发信成功 -> ${options.to}`);
  return true;
}

// ===== 统一发送入口 =====

async function sendMail(options: MailOptions): Promise<void> {
  // 优先 Resend
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    await sendViaResend(options);
    return;
  }

  // 其次 SMTP
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    await sendViaSmtp(options);
    return;
  }

  throw new Error(
    "邮件服务未配置，请设置 RESEND_API_KEY + EMAIL_FROM（推荐），或 SMTP_HOST + SMTP_USER + SMTP_PASS + EMAIL_FROM"
  );
}

// ===== 业务方法 =====

// 发送验证码
export async function sendEmailCode(email: string, code: string) {
  try {
    await sendMail({
      to: email,
      subject: "云端私人网址仓库 - 验证码",
      text: `您的验证码是：${code}，5分钟内有效。如果不是您本人操作，请忽略此邮件。`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">云端私人网址仓库</h2>
          <p style="color: #666; font-size: 16px;">您的验证码是：</p>
          <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; color: #3b82f6; letter-spacing: 5px;">${code}</span>
          </div>
          <p style="color: #999; font-size: 14px;">验证码5分钟内有效。如果不是您本人操作，请忽略此邮件。</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("发送邮件失败:", error);
    throw new Error("发送验证码失败，请稍后重试");
  }
}

// 测试邮件服务连接
export async function testEmailConnection() {
  try {
    if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
      console.log("[Email] Resend 已配置");
      return true;
    }
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const nodemailer = (await import("nodemailer")).default;
      const port = parseInt(process.env.SMTP_PORT || "465", 10);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transporter.verify();
      console.log("[Email] SMTP 连接成功");
      return true;
    }
    console.warn("[Email] 未配置任何邮件渠道");
    return false;
  } catch (error) {
    console.error("[Email] 连接失败:", error);
    return false;
  }
}
