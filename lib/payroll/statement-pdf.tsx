/**
 * Server-side pay-statement PDF (brief 4.6.4). Built with @react-pdf/renderer.
 * Formats employer-supplied figures; it does not calculate tax or withholding.
 */
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate, formatMoney } from "@/lib/format";
import { PAYROLL_DISCLAIMER } from "./statement";

export interface PayStatementPdfData {
  business: { name: string; address: string | null; email: string | null };
  employee: { name: string; ref: string };
  ref: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  paymentDate: string;
  earnings: { label: string; amountCents: number }[];
  grossCents: number;
  deductions: { label: string; amountCents: number }[];
  totalDeductionsCents: number;
  netCents: number;
  hours: number | null;
  hourlyRateCents: number | null;
  ytd: { grossCents: number; deductionsCents: number; netCents: number } | null;
  status: string;
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, color: "#1F2A2A", fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 18 },
  businessName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#0D4042" },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0D4042", textAlign: "right" },
  draftLabel: { marginTop: 4, fontSize: 10, fontFamily: "Helvetica-Bold", color: "#8A5A00", textAlign: "right" },
  muted: { color: "#5A6666", fontSize: 10 },
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#0D4042",
    marginBottom: 4,
    marginTop: 14,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#DEEBE3",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontFamily: "Helvetica-Bold",
    color: "#0D4042",
    fontSize: 10,
  },
  row: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E3DDD1",
  },
  label: { flex: 1 },
  amount: { width: 100, textAlign: "right" },
  totals: { marginTop: 12, alignSelf: "flex-end", width: 260 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  totalBold: { fontFamily: "Helvetica-Bold", fontSize: 13, color: "#0D4042" },
  notice: { marginTop: 20, padding: 12, backgroundColor: "#F4E3C3" },
  footer: { marginTop: 18 },
});

export function PayStatementPdfDocument({ data }: { data: PayStatementPdfData }) {
  const money = (cents: number) => formatMoney(cents / 100);
  return (
    <Document title={`Pay statement ${data.ref} — ${data.employee.name}`} author={data.business.name}>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.businessName}>{data.business.name}</Text>
            {data.business.address && <Text style={styles.muted}>{data.business.address}</Text>}
            {data.business.email && <Text style={styles.muted}>{data.business.email}</Text>}
          </View>
          <View>
            <Text style={styles.title}>Pay statement</Text>
            <Text style={styles.muted}>Ref {data.ref}</Text>
            {data.status === "draft" && (
              <Text style={styles.draftLabel}>DRAFT — employer-supplied figures</Text>
            )}
          </View>
        </View>

        <View>
          <Text style={styles.sectionTitle}>Employee</Text>
          <Text>{data.employee.name}</Text>
          <Text style={styles.muted}>Employee reference: {data.employee.ref}</Text>
        </View>

        <View>
          <Text style={styles.sectionTitle}>Pay period</Text>
          <Text>
            {formatDate(data.payPeriodStart)} – {formatDate(data.payPeriodEnd)}
          </Text>
          <Text style={styles.muted}>Payment date: {formatDate(data.paymentDate)}</Text>
          {data.hours !== null && data.hourlyRateCents !== null && (
            <Text style={styles.muted}>
              Hours: {data.hours} at {money(data.hourlyRateCents)} per hour
            </Text>
          )}
        </View>

        <Text style={styles.sectionTitle}>Gross earnings</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.label}>Earnings</Text>
          <Text style={styles.amount}>Amount (USD)</Text>
        </View>
        {data.earnings.map((line, index) => (
          <View key={`e-${index}`} style={styles.row}>
            <Text style={styles.label}>{line.label}</Text>
            <Text style={styles.amount}>{money(line.amountCents)}</Text>
          </View>
        ))}
        <View style={styles.row}>
          <Text style={[styles.label, { fontFamily: "Helvetica-Bold" }]}>Gross earnings</Text>
          <Text style={[styles.amount, { fontFamily: "Helvetica-Bold" }]}>{money(data.grossCents)}</Text>
        </View>

        <Text style={styles.sectionTitle}>Employee deductions</Text>
        {data.deductions.length === 0 ? (
          <Text style={styles.muted}>No deductions supplied by the employer.</Text>
        ) : (
          <>
            <View style={styles.tableHeader}>
              <Text style={styles.label}>Deduction</Text>
              <Text style={styles.amount}>Amount (USD)</Text>
            </View>
            {data.deductions.map((line, index) => (
              <View key={`d-${index}`} style={styles.row}>
                <Text style={styles.label}>{line.label}</Text>
                <Text style={styles.amount}>{money(line.amountCents)}</Text>
              </View>
            ))}
          </>
        )}
        <View style={styles.row}>
          <Text style={[styles.label, { fontFamily: "Helvetica-Bold" }]}>Total deductions</Text>
          <Text style={[styles.amount, { fontFamily: "Helvetica-Bold" }]}>
            {money(data.totalDeductionsCents)}
          </Text>
        </View>

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.totalBold}>Net pay</Text>
            <Text style={styles.totalBold}>{money(data.netCents)}</Text>
          </View>
          <Text style={styles.muted}>Net pay = gross earnings − employee deductions.</Text>
        </View>

        {data.ytd && (
          <View>
            <Text style={styles.sectionTitle}>Year to date (supplied by employer)</Text>
            <View style={styles.totalRow}>
              <Text>Gross</Text>
              <Text>{money(data.ytd.grossCents)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text>Deductions</Text>
              <Text>{money(data.ytd.deductionsCents)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>Net</Text>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{money(data.ytd.netCents)}</Text>
            </View>
          </View>
        )}

        <View style={styles.notice}>
          <Text>{PAYROLL_DISCLAIMER}</Text>
        </View>
        <View style={styles.footer}>
          <Text style={styles.muted}>Amounts in USD; dates MM/DD/YYYY.</Text>
        </View>
      </Page>
    </Document>
  );
}
