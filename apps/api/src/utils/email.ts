import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === 'true',
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export interface EmailMessage {
  to: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

function buildEditorialHtml(msg: EmailMessage): string {
  const ctaBlock =
    msg.ctaLabel && msg.ctaUrl
      ? `<p style="margin:28px 0 8px;">
           <a href="${msg.ctaUrl}" style="display:inline-block;background:#B84A2F;color:#FFFFFF;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;font-size:14px;">
             ${msg.ctaLabel}
           </a>
         </p>`
      : '';

  return `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background:#FAF8F5;font-family:'Plus Jakarta Sans',Helvetica,Arial,sans-serif;color:#181715;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E0D6;border-radius:10px;overflow:hidden;">
      <div style="padding:24px 32px;border-bottom:1px solid #E6E0D6;background:#F3EFE9;">
        <span style="font-family:Georgia,serif;font-size:22px;letter-spacing:-0.02em;color:#181715;">LocalBook</span>
      </div>
      <div style="padding:32px;">
        <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:24px;font-weight:500;color:#181715;">${msg.heading}</h1>
        <div style="font-size:15px;line-height:1.65;color:#4A4640;">${msg.bodyHtml}</div>
        ${ctaBlock}
      </div>
      <div style="padding:18px 32px;border-top:1px solid #E6E0D6;font-size:12px;color:#78726A;">
        LocalBook — Curated local discovery and booking.
      </div>
    </div>
  </body>
</html>`;
}

export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const html = buildEditorialHtml(msg);
  const smtp = getTransporter();

  if (!smtp) {
    logger.info(
      { to: msg.to, subject: msg.subject, ctaUrl: msg.ctaUrl },
      'SMTP not configured — email logged for development',
    );
    return false;
  }

  try {
    await smtp.sendMail({
      from: env.EMAIL_FROM,
      to: msg.to,
      subject: msg.subject,
      html,
    });
    return true;
  } catch (err) {
    logger.error({ err, to: msg.to, subject: msg.subject }, 'Failed to send email');
    return false;
  }
}
