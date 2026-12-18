import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { payStatementsEnabled } from "@/lib/features";
import { renderPayStatementPdfForBusiness } from "@/lib/payroll/pdf-service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /pay-statements/:id/pdf — server-rendered pay statement PDF.
 * Ownership is checked with the signed-in user's session first; the render
 * then reads live figures scoped to that business.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!payStatementsEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });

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

  const pdf = await renderPayStatementPdfForBusiness(createAdminClient(), business.id as string, id);
  if (!pdf) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new Response(new Uint8Array(pdf.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="pay-statement-${pdf.ref}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
