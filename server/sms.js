/**
 * Mobile phone normalization and SMS OTP delivery for Farmer's Connect.
 * Supports Twilio, Fast2SMS, and MSG91 via environment variables,
 * with a transparent local/demo fallback when no SMS provider is configured.
 */

export function normalizePhoneNumber(rawPhone) {
  const stripped = String(rawPhone || '').replace(/[\s\-().]/g, '').trim();
  if (!stripped || stripped.toLowerCase().startsWith('email:')) {
    return { valid: false, error: 'Please enter a valid 10-digit mobile number.' };
  }

  let match;
  if ((match = stripped.match(/^\+91(\d{10})$/))) {
    return { valid: true, dbPhone: match[1], e164Phone: `+91${match[1]}`, national: match[1] };
  }
  if ((match = stripped.match(/^91(\d{10})$/))) {
    return { valid: true, dbPhone: match[1], e164Phone: `+91${match[1]}`, national: match[1] };
  }
  if ((match = stripped.match(/^0(\d{10})$/))) {
    return { valid: true, dbPhone: match[1], e164Phone: `+91${match[1]}`, national: match[1] };
  }
  if ((match = stripped.match(/^(\d{10})$/))) {
    return { valid: true, dbPhone: match[1], e164Phone: `+91${match[1]}`, national: match[1] };
  }
  if ((match = stripped.match(/^\+(\d{8,15})$/))) {
    return { valid: true, dbPhone: `+${match[1]}`, e164Phone: `+${match[1]}`, national: match[1] };
  }

  return {
    valid: false,
    error: 'Please enter a valid 10-digit mobile number (e.g., 9876543210 or +919876543210).',
  };
}

export function getConfiguredSmsProvider() {
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_MESSAGING_SERVICE_SID)
  ) {
    return 'twilio';
  }
  if (process.env.FAST2SMS_API_KEY) {
    return 'fast2sms';
  }
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    return 'msg91';
  }
  return 'demo';
}

export async function sendOtpSms({ dbPhone, e164Phone, national, otp, purpose }) {
  const purposeLabel = purpose === 'reset_password' ? 'password reset' : 'account registration';
  const message = `Your Farmer's Connect OTP for ${purposeLabel} is ${otp}. Valid for 10 minutes. Do not share this code.`;

  // 1. Twilio
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_MESSAGING_SERVICE_SID)
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID.trim();
    const token = process.env.TWILIO_AUTH_TOKEN.trim();
    const params = new URLSearchParams({
      To: e164Phone,
      Body: message,
    });
    if (process.env.TWILIO_MESSAGING_SERVICE_SID) {
      params.set('MessagingServiceSid', process.env.TWILIO_MESSAGING_SERVICE_SID.trim());
    } else {
      params.set('From', process.env.TWILIO_FROM_NUMBER.trim());
    }

    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Twilio SMS delivery failed. Check TWILIO_* credentials and destination number.');
    }
    return { sent: true, provider: 'twilio', messageId: data.sid || '' };
  }

  // 2. Fast2SMS (India)
  if (process.env.FAST2SMS_API_KEY) {
    const apiKey = process.env.FAST2SMS_API_KEY.trim();
    const route = (process.env.FAST2SMS_ROUTE || (process.env.FAST2SMS_TEMPLATE_ID ? 'dlt' : 'q')).trim();
    const targetNumber = national || dbPhone.replace(/^\+/, '');
    const payload =
      route === 'dlt'
        ? {
            route: 'dlt',
            sender_id: (process.env.FAST2SMS_SENDER_ID || 'FSTSMS').trim(),
            message: (process.env.FAST2SMS_TEMPLATE_ID || '').trim(),
            variables_values: otp,
            flash: 0,
            numbers: targetNumber,
          }
        : route === 'otp'
          ? {
              route: 'otp',
              variables_values: otp,
              flash: 0,
              numbers: targetNumber,
            }
          : {
              route: 'q',
              message,
              language: 'english',
              flash: 0,
              numbers: targetNumber,
            };

    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.return === false) {
      const errMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
      throw new Error(errMsg || 'Fast2SMS delivery failed. Check FAST2SMS_API_KEY and route settings.');
    }
    return { sent: true, provider: 'fast2sms', messageId: data.request_id || '' };
  }

  // 3. MSG91 (India / Global)
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const authkey = process.env.MSG91_AUTH_KEY.trim();
    const templateId = process.env.MSG91_TEMPLATE_ID.trim();
    const mobileDigits = e164Phone.replace(/^\+/, '');

    const res = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: templateId,
        mobile: mobileDigits,
        otp,
        otp_expiry: 10,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === 'error') {
      throw new Error(data.message || 'MSG91 OTP delivery failed. Check MSG91_AUTH_KEY and MSG91_TEMPLATE_ID.');
    }
    return { sent: true, provider: 'msg91', messageId: data.request_id || '' };
  }

  // 4. Demo / Local Dev fallback when no SMS provider env vars are configured
  if (process.env.SMS_DEMO_FALLBACK === 'false') {
    throw new Error('SMS gateway is not configured. Set TWILIO_*, FAST2SMS_API_KEY, or MSG91_AUTH_KEY.');
  }
  console.log(`[Farmer's Connect SMS Demo OTP] (${purpose}) ${e164Phone} -> ${otp}`);
  return { sent: false, provider: 'demo', demoOtp: otp };
}
