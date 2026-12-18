import "server-only";
import { Resend } from "resend";
import { classifyResendResult, type ProviderOutcome } from "./approval";

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
  attachment: { filename: string; contentBase64: string };
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim());
}

/**
 * Send one email through Resend with an Idempotency-Key so a retry of the
 * same request cannot create a second email. Never throws: returns a
 * classified outcome (sent / failed / uncertain).
 */
export async function sendEmailWithResend(
  email: OutboundEmail,
  idempotencyKey: string,
): Promise<ProviderOutcome> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return { status: "failed", error: "Email is not configured (RESEND_API_KEY / RESEND_FROM_EMAIL)." };
  }
  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send(
      {
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        attachments: [
          {
            filename: email.attachment.filename,
            content: Buffer.from(email.attachment.contentBase64, "base64"),
          },
        ],
      },
      { idempotencyKey },
    );
    return classifyResendResult(result as Parameters<typeof classifyResendResult>[0]);
  } catch (error) {
    return classifyResendResult({
      thrown: true,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
