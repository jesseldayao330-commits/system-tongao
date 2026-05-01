import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Bill, Customer, Payment, balanceOf, formatPHP, getBills, getCustomers, getPayments, recordPayment, uid } from "@/lib/billing-store";
import { toast } from "sonner";

export const Route = createFileRoute("/payments")({ component: PaymentsPage });

function PaymentsPage() {
  const [unpaidBills, setUnpaidBills] = useState<Bill[]>([]);
  const [billId, setBillId] = useState("");
  const [amount, setAmount] = useState(0);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [balances, setBalances] = useState<Record<string, number>>({});

  const refresh = async () => {
    const [bs, ps, cs] = await Promise.all([getBills(), getPayments(), getCustomers()]);
    const unpaid = bs.filter((b) => b.status === "unpaid");
    setUnpaidBills(unpaid);
    setPayments(ps);
    setCustomers(Object.fromEntries(cs.map((c) => [c.id, c])));
    const balPairs = await Promise.all(unpaid.map(async (b) => [b.id, await balanceOf(b.id)] as const));
    setBalances(Object.fromEntries(balPairs));
  };
  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    if (billId) balanceOf(billId).then(setAmount);
  }, [billId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billId) return toast.error("Select a bill");
    if (amount <= 0) return toast.error("Amount must be greater than zero");
    const bill = unpaidBills.find((b) => b.id === billId);
    if (!bill) return;
    await recordPayment({
      id: uid("P-"),
      bill_id: billId,
      customer_id: bill.customer_id,
      amount,
      paid_at: new Date().toISOString(),
    });
    toast.success("Payment recorded");
    setBillId(""); setAmount(0);
    await refresh();
  };

  return (
    <AppShell>
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Cash In</div>
        <h1 className="text-3xl font-bold">Payments</h1>
        <p className="text-muted-foreground">Record and track payments</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <h2 className="font-semibold mb-4">Record Payment</h2>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label>Unpaid Bill</Label>
              <Select value={billId} onValueChange={setBillId}>
                <SelectTrigger><SelectValue placeholder="Select bill" /></SelectTrigger>
                <SelectContent>
                  {unpaidBills.map((b) => {
                    const c = customers[b.customer_id];
                    return (
                      <SelectItem key={b.id} value={b.id}>
                        {c?.name ?? b.customer_id} — {b.billing_month} — {formatPHP(balances[b.id] ?? 0)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amount (₱)</Label>
              <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(parseFloat(e.target.value) || 0)} />
            </div>
            <Button type="submit" className="w-full">Save Payment</Button>
          </form>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <div className="p-4 border-b font-semibold">Payment History</div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Resident</TableHead>
                <TableHead>Bill</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 && (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-10">No payments yet</TableCell></TableRow>
              )}
              {payments.map((p) => {
                const c = customers[p.customer_id];
                return (
                  <TableRow key={p.id}>
                    <TableCell>{new Date(p.paid_at).toLocaleString()}</TableCell>
                    <TableCell>{c?.name ?? p.customer_id}</TableCell>
                    <TableCell className="font-mono text-xs">{p.bill_id.slice(0, 10)}</TableCell>
                    <TableCell className="text-right font-medium">{formatPHP(Number(p.amount))}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </AppShell>
  );
}
