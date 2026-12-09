import nodemailer from "nodemailer";
import { env } from "../config/env.js";

interface SendEmailInput {
  to: string;
  subject: string;
  title: string;
  message: string;
}

const isSmtpConfigured = Boolean(
  env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS,
);

const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    })
  : null;

export class EmailService {
  static async sendNotificationEmail({
    to,
    subject,
    title,
    message,
  }: SendEmailInput) {
    if (!transporter) {
      console.log(
        `📧 [Email Preview - SMTP not configured] To: ${to} | Subject: ${subject} | ${message}`,
      );
      return;
    }

    await transporter.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      html: `
        <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #09090b; color: #f4f4f5; border-radius: 12px; border: 1px solid #27272a;">
          <h2 style="margin: 0 0 12px; color: #818cf8; font-size: 18px;">KaryoDesk Notification</h2>
          <h3 style="margin: 0 0 8px; font-size: 15px; color: #ffffff;">${title}</h3>
          <p style="margin: 0 0 20px; font-size: 13px; color: #a1a1aa; line-height: 1.5;">${message}</p>
          <a href="${env.CLIENT_URL}" style="display: inline-block; padding: 10px 18px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">Open KaryoDesk</a>
        </div>
      `,
    });
  }
}
