import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /expenses/:id/receipt — opens the stored receipt image.
 *
 * The "receipts" bucket is private (migration 0005). This handler checks the
 * session, confirms the expense belongs to the signed-in owner's business,
 * then redirects to a short-lived signed URL. The storage RLS policies also
 * require the object path to sit under that business's folder.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("confirmed", true)
    .maybeSingle();
  if (expenseError) {
    console.error("[expense receipt]", expenseError);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const receiptPath = (expense?.receipt_path as string | null | undefined) ?? null;
  if (!receiptPath) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: signed, error: signError } = await supabase.storage
    .from("receipts")
    .createSignedUrl(receiptPath, 60);
  if (signError || !signed?.signedUrl) {
    console.error("[expense receipt] sign", signError);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: signed.signedUrl,
      "Cache-Control": "private, no-store",
    },
  });
}
