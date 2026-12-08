import { ADMIN_CREDENTIALS } from './admin-config.js';

/**
 * Sends a user query or feedback directly to the Admin's email address.
 * Uses Resend API if RESEND_API_KEY is configured, or FormSubmit AJAX as fallback.
 */
export async function sendAdminQueryEmail({
  type,
  userName,
  userRole,
  userPhone,
  userEmail,
  rating,
  subject,
  message,
}) {
  const toEmail = ADMIN_CREDENTIALS.username;
  const label = type === 'feedback' ? 'Feedback' : 'Query';
  const emailSubject = `[Farmer's Connect ${label}] ${subject}`;
  const textBody = [
    `New ${label} from Farmer's Connect`,
    `----------------------------------`,
    `From: ${userName} (${userRole})`,
    `Phone: ${userPhone || 'N/A'}`,
    `Email: ${userEmail || 'N/A'}`,
    rating ? `Rating: ${rating}/5 stars` : null,
    `Subject: ${subject}`,
    ``,
    `Message:`,
    message,
    ``,
    `Sign in to your Farmer's Connect Admin Console (#owner-access) to clarify this ${label.toLowerCase()}.`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  // 1. Preferred: Resend API (when RESEND_API_KEY is configured in environment variables)
  if (process.env.RESEND_API_KEY) {
    try {
      const fromAddr = process.env.RESEND_FROM_EMAIL || "Farmer's Connect <onboarding@resend.dev>";
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [toEmail],
          reply_to: userEmail || undefined,
          subject: emailSubject,
          text: textBody,
        }),
      });
      if (res.ok) return { sent: true, provider: 'resend' };
    } catch {
      // fall through to backup
    }
  }

  // 2. Fallback: FormSubmit.co AJAX endpoint (forwards directly to admin email once activated)
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(toEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        _subject: emailSubject,
        _template: 'table',
        _captcha: 'false',
        type: label,
        from_user: `${userName} (${userRole})`,
        phone: userPhone || 'N/A',
        email: userEmail || 'noreply@farmersconnect.local',
        rating: rating ? `${rating}/5` : 'N/A',
        subject,
        message,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && (data.success === 'true' || data.success === true)) {
      return { sent: true, provider: 'formsubmit' };
    }
  } catch {
    // ignore network failure so user submission still succeeds in DB
  }

  return { sent: false, provider: 'database-only' };
}
