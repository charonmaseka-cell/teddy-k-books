import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { nextReplyStatus, type MetaStatusUpdate } from "./meta-payload";

/**
 * Record Meta delivery status events (sent / delivered / read / failed) and
 * advance the reply status on the inbound message they belong to.
 *
 * Repeated deliveries are harmless: status rows are unique per
 * (provider, message id, status), and nextReplyStatus only moves forward.
 */
export async function applyMetaStatuses(
  admin: AdminClient,
  statuses: MetaStatusUpdate[],
): Promise<void> {
  for (const status of statuses) {
    const { error } = await admin.from("whatsapp_message_statuses").upsert(
      {
        provider: "meta",
        provider_message_id: status.messageId,
        status: status.status,
        recipient_e164: status.recipient,
        error: status.error,
        occurred_at: status.timestamp,
      },
      { onConflict: "provider,provider_message_id,status", ignoreDuplicates: true },
    );
    if (error) {
      console.error("[meta webhook] status insert failed", error.code);
      continue;
    }

    // Outbound replies are stored on the inbound message they answer.
    const { data: rows } = await admin
      .from("whatsapp_messages")
      .select("id, reply_status")
      .eq("reply_message_id", status.messageId)
      .limit(1);
    const row = rows?.[0];
    if (!row) continue;
    const next = nextReplyStatus((row.reply_status as string | null) ?? null, status.status);
    if (!next) continue;
    const { error: updateError } = await admin
      .from("whatsapp_messages")
      .update({ reply_status: next })
      .eq("id", row.id);
    if (updateError) console.error("[meta webhook] reply status update failed", updateError.code);
  }
}
