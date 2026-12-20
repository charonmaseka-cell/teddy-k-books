import { afterEach, describe, expect, it } from "vitest";
import {
  payStatementEmailEnabled,
  payStatementsEnabled,
  whatsappEnabled,
} from "./features";

const KEYS = [
  "TKB_ENABLE_WHATSAPP",
  "TKB_ENABLE_PAY_STATEMENTS",
  "TKB_ENABLE_PAY_STATEMENT_EMAIL",
] as const;

afterEach(() => {
  for (const key of KEYS) delete process.env[key];
});

describe("feature switches", () => {
  it("defaults every switch to off", () => {
    expect(whatsappEnabled()).toBe(false);
    expect(payStatementsEnabled()).toBe(false);
    expect(payStatementEmailEnabled()).toBe(false);
  });

  it("enables only the exact lowercase value true", () => {
    process.env.TKB_ENABLE_PAY_STATEMENTS = "TRUE";
    process.env.TKB_ENABLE_WHATSAPP = "1";
    process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL = "yes";
    expect(payStatementsEnabled()).toBe(false);
    expect(whatsappEnabled()).toBe(false);
    expect(payStatementEmailEnabled()).toBe(false);
  });

  it("runs the demo configuration: pay statements on, WhatsApp and statement email off", () => {
    process.env.TKB_ENABLE_WHATSAPP = "false";
    process.env.TKB_ENABLE_PAY_STATEMENTS = "true";
    process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL = "false";
    expect(whatsappEnabled()).toBe(false);
    expect(payStatementsEnabled()).toBe(true);
    expect(payStatementEmailEnabled()).toBe(false);
  });

  it("keeps pay-statement email independent of WhatsApp and pay statements", () => {
    process.env.TKB_ENABLE_WHATSAPP = "false";
    process.env.TKB_ENABLE_PAY_STATEMENTS = "true";
    process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL = "true";
    expect(payStatementEmailEnabled()).toBe(true);
    expect(payStatementsEnabled()).toBe(true);
    expect(whatsappEnabled()).toBe(false);

    delete process.env.TKB_ENABLE_PAY_STATEMENTS;
    process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL = "true";
    expect(payStatementEmailEnabled()).toBe(true);
    expect(payStatementsEnabled()).toBe(false);
    expect(whatsappEnabled()).toBe(false);
  });
});
