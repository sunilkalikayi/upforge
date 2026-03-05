import { resend, EMAIL_FROM } from './resend';

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  if (!resend) {
    console.warn('[email] Resend not configured — skipping email to', params.to);
    return;
  }
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
  } catch (error) {
    console.error('[email] Failed to send email:', error);
  }
}
