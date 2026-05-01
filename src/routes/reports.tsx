import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Bill, Customer, balanceOf, formatPHP, getBills, getCustomers, getPayments } from "@/lib/billing-store";
import { Printer } from "lucide-react";

export const Route = createFileRoute("/reports")({ component: ReportsPage });

function ReportsPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [bills, setBills] = useState<Bill[]>([]);
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [revenue, setRevenue] = useState(0);

  useEffect(() => {
    (async () => {
      const [allBills, allPays, cs] = await Promise.all([getBills(), getPayments(), getCustomers()]);
      const monthBills = allBills.filter((b) => b.billing_month === month);
      setBills(monthBills);
      setCustomers(Object.fromEntries(cs.map((c) => [c.id, c])));
      setRevenue(allPays.filter((p) => p.paid_at.slice(0, 7) === month).reduce((s, p) => s + Number(p.amount), 0));
      const balPairs = await Promise.all(monthBills.map(async (b) => [b.id, await balanceOf(b.id)] as const));
      setBalances(Object.fromEntries(balPairs));
    })();
  }, [month]);

  const billed = bills.reduce((s, b) => s + Number(b.total), 0);
  const paid = bills.filter((b) => b.status === "paid");
  const unpaid = bills.filter((b) => b.status === "unpaid");

  return (
    <AppShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Insights</div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-muted-foreground">Monthly billing summary</p>
        </div>
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" />Print</Button>
      </div>

      <Card className="p-4 mb-4 max-w-xs">
        <Label>Billing Month</Label>
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Card className="p-5"><div className="text-xs uppercase text-muted-foreground">Total Billed</div><div className="text-2xl font-bold mt-2">{formatPHP(billed)}</div></Card>
        <Card className="p-5"><div className="text-xs uppercase text-muted-foreground">Revenue Collected</div><div className="text-2xl font-bold mt-2">{formatPHP(revenue)}</div></Card>
        <Card className="p-5"><div className="text-xs uppercase text-muted-foreground">Bills (Paid / Unpaid)</div><div className="text-2xl font-bold mt-2">{paid.length} / {unpaid.length}</div></Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b font-semibold">Bills for {month}</div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Resident</TableHead>
              <TableHead className="text-right">kWh</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bills.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-10">No bills this month</TableCell></TableRow>
            )}
            {bills.map((b) => {
              const c = customers[b.customer_id];
              return (
                <TableRow key={b.id}>
                  <TableCell>{c?.name ?? b.customer_id}</TableCell>
                  <TableCell className="text-right">{b.consumption}</TableCell>
                  <TableCell className="text-right">{formatPHP(Number(b.total))}</TableCell>
                  <TableCell className="text-right">{formatPHP(balances[b.id] ?? 0)}</TableCell>
                  <TableCell><Badge variant={b.status === "paid" ? "default" : "destructive"}>{b.status}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </AppShell>
  );
}
