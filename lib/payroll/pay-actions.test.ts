import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn(),
  renderPdf: vi.fn(),
  handleSend: vi.fn(),
  createAdmin: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  redirect: mocks.redirect,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/payroll/pdf-service", () => ({
  renderPayStatementPdfForBusiness: mocks.renderPdf,
}));
vi.mock("@/lib/payroll/email", () => ({
  handleSendPayStatementDraft: mocks.handleSend,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/whatsapp/invoice-email", () => ({
  EMAIL_DRAFT_TTL_MS: 1,
  nextEmailRef: vi.fn(),
}));

import {
  approveAndSendPayStatementEmail,
  cancelPayStatementEmail,
  preparePayStatementEmail,
} from "@/app/(app)/pay-statements/actions";

function form() {
  const data = new FormData();
  data.set("statement_id", "stmt-1");
  data.set("ref", "P-001");
  return data;
}

beforeEach(() => {
  mocks.notFound.mockClear();
  mocks.redirect.mockClear();
  mocks.renderPdf.mockClear();
  mocks.handleSend.mockClear();
  mocks.createAdmin.mockClear();
  mocks.createClient.mockClear();
  delete process.env.TKB_ENABLE_PAY_STATEMENTS;
  delete process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL;
});

afterEach(() => {
  delete process.env.TKB_ENABLE_PAY_STATEMENTS;
  delete process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL;
});

describe("pay-statement email actions are disabled by default", () => {
  const actions = [
    ["preparePayStatementEmail", preparePayStatementEmail],
    ["approveAndSendPayStatementEmail", approveAndSendPayStatementEmail],
    ["cancelPayStatementEmail", cancelPayStatementEmail],
  ] as const;

  it.each(actions)(
    "%s is blocked while pay statements are enabled but statement email is not",
    async (_name, action) => {
      process.env.TKB_ENABLE_PAY_STATEMENTS = "true";
      await expect(action(form())).rejects.toThrow("NEXT_NOT_FOUND");
      expect(mocks.notFound).toHaveBeenCalled();
      expect(mocks.renderPdf).not.toHaveBeenCalled();
      expect(mocks.handleSend).not.toHaveBeenCalled();
      expect(mocks.createAdmin).not.toHaveBeenCalled();
    },
  );

  it.each(actions)("%s is blocked while pay statements themselves are disabled", async (_name, action) => {
    process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL = "true";
    await expect(action(form())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalled();
    expect(mocks.renderPdf).not.toHaveBeenCalled();
    expect(mocks.handleSend).not.toHaveBeenCalled();
  });
});
