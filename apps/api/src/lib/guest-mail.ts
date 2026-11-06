export type GuestOtpMail = {
  to: string;
  code: string;
  eventName: string;
};

export type GuestMailer = {
  configured: boolean;
  sendOtp(message: GuestOtpMail): Promise<void>;
};

async function postJson(url: string, body: unknown, headers: Record<string, string>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Email delivery failed (${response.status})`);
  }
}

export function createGuestMailer(env: NodeJS.ProcessEnv = process.env): GuestMailer {
  const resendKey = env.RESEND_API_KEY;
  const from = env.GUEST_OTP_FROM;
  const webhook = env.GUEST_OTP_WEBHOOK_URL;

  if (resendKey && from) {
    return {
      configured: true,
      async sendOtp(message) {
        await postJson(
          "https://api.resend.com/emails",
          {
            from,
            to: [message.to],
            subject: `${message.eventName} verification code`,
            text: `Your Snap2Snap code is ${message.code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`,
          },
          { Authorization: `Bearer ${resendKey}` }
        );
      },
    };
  }

  if (webhook) {
    return {
      configured: true,
      async sendOtp(message) {
        await postJson(webhook, message, {});
      },
    };
  }

  return {
    configured: false,
    async sendOtp() {
      throw new Error("Email delivery is not configured");
    },
  };
}
