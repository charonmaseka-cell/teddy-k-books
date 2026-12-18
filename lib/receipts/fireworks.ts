import "server-only";
import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";
import { parseReceiptExtraction, type ReceiptExtraction } from "./parse";

/**
 * Fireworks (OpenAI-compatible) receipt extraction with an open-weight vision
 * model. The model ID lives in one config value: FIREWORKS_VISION_MODEL.
 *
 * The API key is read from TKB_FIREWORKS_API_KEY (not FIREWORKS_API_KEY):
 * the Nexus CLI exports FIREWORKS_API_KEY into every shell session, which
 * would override the value in .env.local and bill the wrong key.
 */
export const FIREWORKS_CHAT_URL = "https://api.fireworks.ai/inference/v1/chat/completions";

export function getFireworksConfig(): { apiKey: string; model: string } {
  const apiKey = process.env.TKB_FIREWORKS_API_KEY;
  const model = process.env.FIREWORKS_VISION_MODEL;
  if (!apiKey || !model) {
    throw new Error(
      "Receipt extraction is not configured: set TKB_FIREWORKS_API_KEY and FIREWORKS_VISION_MODEL in .env.local.",
    );
  }
  return { apiKey, model };
}

export function buildReceiptPrompt(): string {
  const categories = EXPENSE_CATEGORIES.map((c) => `${c.value} (${c.label})`).join(", ");
  return [
    "You read a photo of a business receipt and extract five fields.",
    "Reply with ONLY a JSON object, no prose, with exactly these keys:",
    '  "date": the receipt date as YYYY-MM-DD (use the transaction date if several appear),',
    '  "vendor": the merchant name as printed,',
    '  "amount": the final total paid, as a decimal string like "42.80",',
    '  "currency": the 3-letter ISO currency code printed or shown (for example "USD" for a dollar sign or US dollars, "EUR" for euros). Use "USD" when the receipt shows $ or no other currency; use null only if you truly cannot tell,',
    '  "category": exactly one of these values: ' + categories + ".",
    "Choose the category that best fits the vendor and items; use other when unsure.",
    "If a field is unreadable, use null for it.",
  ].join("\n");
}

interface FireworksChoiceMessage {
  content?: string | Array<{ type?: string; text?: string }>;
}

export async function extractReceiptWithFireworks(input: {
  base64: string;
  mimeType: string;
}): Promise<ReceiptExtraction> {
  const { apiKey, model } = getFireworksConfig();

  const response = await fetch(FIREWORKS_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: buildReceiptPrompt() },
            {
              type: "image_url",
              image_url: { url: `data:${input.mimeType};base64,${input.base64}` },
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`Fireworks returned ${response.status}: ${body}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: FireworksChoiceMessage }>;
  };
  const content = json.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.map((part) => part.text ?? "").join("")
        : "";
  if (!text) throw new Error("Fireworks returned an empty reply.");

  return parseReceiptExtraction(text);
}
