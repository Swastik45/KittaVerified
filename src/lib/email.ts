import nodemailer from 'nodemailer';
import { escapeHtml, type ValidatedContact } from '@/lib/contact';

const RESERVED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.net',
  'example.org',
  'test.com',
  'test.net',
  'test.org',
  'invalid',
  'localhost',
  'local',
]);

export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalized)) return false;

  const parts = normalized.split('@');
  const domain = parts.length === 2 ? parts[1].toLowerCase() : '';
  if (!domain || RESERVED_EMAIL_DOMAINS.has(domain)) return false;

  return true;
}

const DEFAULT_OTP_TTL_MS = 5 * 60 * 1000;

function formatOtpTtlLabel(ttlMs: number = DEFAULT_OTP_TTL_MS): string {
  const totalSeconds = Math.max(1, Math.round(ttlMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0 && seconds === 0) {
    return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  }
  if (minutes > 0) {
    return `${minutes} min ${seconds} sec`;
  }
  return `${seconds} seconds`;
}

/**
 * Sends OTP Verification Email using Nodemailer.
 * Automatically logs to dev console if SMTP variables are unconfigured.
 */
export async function sendOtpEmail(
  email: string,
  otp: string,
  options: { ttlMs?: number; isPasswordReset?: boolean } = {}
): Promise<{ sent: boolean; devMode?: boolean }> {
  const ttlMs = options.ttlMs ?? DEFAULT_OTP_TTL_MS;
  const ttlLabel = formatOtpTtlLabel(ttlMs);
  const isReset = options.isPasswordReset ?? false;

  if (!isValidEmail(email)) {
    throw new Error('Please provide a valid email address.');
  }

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT || '587';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || '"KittaVerified Support" <noreply@kittaverified.com>';

  const logDevOtp = () => {
    console.log('\n' + '='.repeat(54));
    console.log('       🌿 KITTAVERIFIED DEVELOPMENT OTP EMAIL 🌿');
    console.log('='.repeat(54));
    console.log(`To:          ${email}`);
    console.log(`Purpose:     ${isReset ? 'Password Reset Verification' : 'Account Activation Verification'}`);
    console.log(`OTP Code:    >>> ${otp} <<<`);
    console.log(`Expires In:  ${ttlLabel}`);
    console.log('='.repeat(54) + '\n');
  };

  if (!host || !user || !pass) {
    console.log('Info: SMTP environment variables not configured. Logging OTP to console for development:');
    logDevOtp();
    return { sent: false, devMode: true };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: parseInt(port, 10),
      secure: parseInt(port, 10) === 465,
      auth: { user, pass },
    });

    const subject = isReset
      ? `${otp} is your KittaVerified Password Reset Code`
      : `${otp} is your KittaVerified Verification Code`;

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background-color: #0a0f0d; color: #f0fdf4; border-radius: 16px; border: 1px solid #166534;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #22c55e; margin: 0; font-size: 28px; letter-spacing: 0.5px;">🌿 KittaVerified</h2>
          <p style="color: #86efac; font-size: 14px; margin-top: 4px;">Empowering Sustainable Futures</p>
        </div>
        <div style="background-color: #121a16; padding: 24px; border-radius: 12px; border: 1px solid #1a2620; text-align: center;">
          <p style="font-size: 16px; color: #dcfce7; margin-top: 0;">${isReset ? 'Your password reset code is:' : 'Your account verification code is:'}</p>
          <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #4ade80; margin: 20px 0; background: #052e16; padding: 16px; border-radius: 8px; border: 1px dashed #22c55e; display: inline-block;">
            ${otp}
          </div>
          <p style="font-size: 13px; color: #86efac; margin-bottom: 0;">This verification code expires in <strong>${ttlLabel}</strong>.</p>
        </div>
        <p style="font-size: 12px; color: #86efac; text-align: center; margin-top: 24px; opacity: 0.8;">
          If you did not request this email, please ignore it or contact our support team.
        </p>
      </div>
    `;

    await transporter.sendMail({
      from,
      to: email,
      subject,
      html: htmlContent,
    });

    return { sent: true };
  } catch (error: any) {
    console.error('Failed to send email via SMTP, logging OTP code to console fallback:', error?.message);
    logDevOtp();
    return { sent: false, devMode: true };
  }
}

const DEFAULT_CONTACT_RECIPIENT = 'psamarpaudel@gmail.com';

/**
 * Sends a contact inquiry email to the site owner using Nodemailer.
 * Falls back cleanly to dev console logging when SMTP variables are unset.
 */
export async function sendContactEmail(
  inquiry: ValidatedContact
): Promise<{ sent: boolean; devMode?: boolean }> {
  const recipient = process.env.CONTACT_EMAIL || DEFAULT_CONTACT_RECIPIENT;
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT || '587';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || '"KittaVerified Contact" <noreply@kittaverified.com>';

  const logDevContact = () => {
    console.log('\n' + '='.repeat(54));
    console.log('       KITTAVERIFIED CONTACT INQUIRY (DEV MODE)');
    console.log('='.repeat(54));
    console.log(`To:       ${recipient}`);
    console.log(`Topic:    ${inquiry.topic}`);
    console.log(`Name:     ${inquiry.name}`);
    console.log(`Contact:  ${inquiry.contact} (${inquiry.contactType})`);
    console.log(`Message:  ${inquiry.message}`);
    console.log('='.repeat(54) + '\n');
  };

  if (!host || !user || !pass) {
    logDevContact();
    return { sent: false, devMode: true };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: parseInt(port, 10),
    secure: parseInt(port, 10) === 465,
    auth: { user, pass },
  });

  const safeName = escapeHtml(inquiry.name);
  const safeContact = escapeHtml(inquiry.contact);
  const safeTopic = escapeHtml(inquiry.topic);
  const safeMessage = escapeHtml(inquiry.message).replace(/\n/g, '<br />');

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f4efe4; color: #0e2418; border: 1px solid #0e2418;">
      <p style="font-family: monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #a83228; margin: 0 0 8px;">KittaVerified · Contact Inquiry</p>
      <h2 style="margin: 0 0 16px; font-size: 20px;">${safeTopic}</h2>
      <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${safeName}</p>
      <p style="margin: 4px 0 16px; font-size: 14px;"><strong>${inquiry.contactType === 'email' ? 'Email' : 'Phone'}:</strong> ${safeContact}</p>
      <div style="padding: 16px; background: #ffffff; border: 1px solid rgba(14,36,24,0.2); font-size: 14px; line-height: 1.6;">
        ${safeMessage}
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from,
      to: recipient,
      replyTo: inquiry.contactType === 'email' ? inquiry.contact : undefined,
      subject: `[KittaVerified] ${inquiry.topic} — ${inquiry.name}`,
      html,
    });
    return { sent: true };
  } catch (error: any) {
    console.error('Failed to send contact email via SMTP, logging to console fallback:', error?.message);
    logDevContact();
    return { sent: false, devMode: true };
  }
}
