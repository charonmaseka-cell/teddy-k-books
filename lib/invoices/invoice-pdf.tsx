/**
 * Server-side invoice PDF (BRIEF 4.3). Built with @react-pdf/renderer.
 * All money is integer cents; dates are MM/DD/YYYY.
 * View-model type and builder live in ./pdf-data.
 */
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate, formatMoney } from "@/lib/format";
import type { InvoicePdfData } from "./pdf-data";

export type { InvoicePdfData } from "./pdf-data";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, color: "#1F2A2A", fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  fromBlock: { flex: 1, paddingRight: 16 },
  businessName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#0D4042" },
  invoiceNumber: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0D4042", textAlign: "right" },
  muted: { color: "#5A6666", fontSize: 10 },
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#0D4042",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  billTo: { marginBottom: 4 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#E3DDD1", marginVertical: 12 },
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
  description: { flex: 1 },
  qty: { width: 60, textAlign: "right" },
  price: { width: 90, textAlign: "right" },
  amount: { width: 90, textAlign: "right" },
  totals: { marginTop: 12, alignSelf: "flex-end", width: 260 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  totalBold: { fontFamily: "Helvetica-Bold", fontSize: 13, color: "#0D4042" },
  payments: { marginTop: 18 },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: "#E3DDD1",
    width: 260,
  },
  paymentInstructions: { marginTop: 20, padding: 12, backgroundColor: "#DEEBE3" },
});

export function InvoicePdfDocument({ data }: { data: InvoicePdfData }) {
  const { business, customer, invoice, lines } = data;

  return (
    <Document title={`Invoice ${invoice.number}`} author={business.name}>
      <Page size="LETTER" style={styles.page}>
        {/* Sender — from Settings → Invoice details */}
        <View style={styles.header}>
          <View style={styles.fromBlock}>
            <Text style={styles.sectionTitle}>From</Text>
            <Text style={styles.businessName}>{business.name}</Text>
            {business.address ? (
              <Text style={styles.muted}>{business.address}</Text>
            ) : null}
            {business.email ? <Text style={styles.muted}>{business.email}</Text> : null}
          </View>
          <View>
            <Text style={styles.invoiceNumber}>Invoice {invoice.number}</Text>
            <Text style={styles.muted}>Issued {formatDate(invoice.issueDate)}</Text>
            <Text style={styles.muted}>Due {formatDate(invoice.dueDate)}</Text>
          </View>
        </View>

        <View style={styles.rule} />

        {/* Customer — only the customer's own details */}
        <View style={styles.billTo}>
          <Text style={styles.sectionTitle}>Bill to</Text>
          <Text>{customer.name}</Text>
          {customer.address ? <Text style={styles.muted}>{customer.address}</Text> : null}
          {customer.email ? <Text style={styles.muted}>{customer.email}</Text> : null}
        </View>

        <View style={styles.rule} />

        <View style={styles.tableHeader}>
          <Text style={styles.description}>Description</Text>
          <Text style={styles.qty}>Qty</Text>
          <Text style={styles.price}>Unit price</Text>
          <Text style={styles.amount}>Amount</Text>
        </View>
        {lines.map((line, index) => (
          <View style={styles.row} key={index} wrap={false}>
            <Text style={styles.description}>{line.description}</Text>
            <Text style={styles.qty}>{line.quantity}</Text>
            <Text style={styles.price}>{formatMoney(line.unitPriceCents / 100)}</Text>
            <Text style={styles.amount}>{formatMoney(line.amountCents / 100)}</Text>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{formatMoney(data.subtotalCents / 100)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalBold}>Total</Text>
            <Text style={styles.totalBold}>{formatMoney(data.totalCents / 100)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Paid</Text>
            <Text>{formatMoney(data.paidCents / 100)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalBold}>Balance due</Text>
            <Text style={styles.totalBold}>{formatMoney(data.balanceDueCents / 100)}</Text>
          </View>
        </View>

        {data.payments.length > 0 ? (
          <View style={styles.payments}>
            <Text style={styles.sectionTitle}>Payments received</Text>
            {data.payments.map((payment, index) => (
              <View style={styles.paymentRow} key={index}>
                <Text>{formatDate(payment.date)}</Text>
                <Text>{formatMoney(payment.amountCents / 100)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {business.paymentInstructions ? (
          <View style={styles.paymentInstructions}>
            <Text style={styles.sectionTitle}>Payment instructions</Text>
            <Text>{business.paymentInstructions}</Text>
          </View>
        ) : null}

        <View style={{ marginTop: 24 }}>
          <Text style={styles.muted}>
            Thank you for your business. Amounts in USD; dates MM/DD/YYYY.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
