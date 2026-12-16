/**
 * Server-side invoice PDF (BRIEF 4.3). Built with @react-pdf/renderer.
 * All money is integer cents; dates are MM/DD/YYYY.
 */
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate, formatMoney } from "@/lib/format";

export interface InvoicePdfData {
  business: {
    name: string;
    address: string | null;
    email: string | null;
    paymentInstructions: string | null;
  };
  customer: {
    name: string;
    email: string | null;
    address: string | null;
  };
  invoice: {
    number: string;
    issueDate: string;
    dueDate: string;
  };
  lines: {
    description: string;
    quantity: string;
    unitPriceCents: number;
    amountCents: number;
  }[];
  subtotalCents: number;
  totalCents: number;
  balanceDueCents: number;
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, color: "#1F2A2A", fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  businessName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#0D4042" },
  invoiceNumber: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0D4042", textAlign: "right" },
  muted: { color: "#5A6666", fontSize: 10 },
  sectionTitle: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#0D4042", marginBottom: 4, textTransform: "uppercase" },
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
  row: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: "#E3DDD1" },
  description: { flex: 1 },
  qty: { width: 60, textAlign: "right" },
  price: { width: 90, textAlign: "right" },
  amount: { width: 90, textAlign: "right" },
  totals: { marginTop: 12, alignSelf: "flex-end", width: 240 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  totalBold: { fontFamily: "Helvetica-Bold", fontSize: 13, color: "#0D4042" },
  paymentInstructions: { marginTop: 24, padding: 12, backgroundColor: "#DEEBE3" },
});

export function InvoicePdfDocument({ data }: { data: InvoicePdfData }) {
  const { business, customer, invoice, lines } = data;

  return (
    <Document title={`Invoice ${invoice.number}`} author={business.name}>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <View>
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

        <View>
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
            <Text>Balance due</Text>
            <Text>{formatMoney(data.balanceDueCents / 100)}</Text>
          </View>
        </View>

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
