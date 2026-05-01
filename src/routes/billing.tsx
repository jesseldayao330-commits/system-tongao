import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Bill, Customer, balanceOf, deleteBill, formatPHP, getBills, getCustomers, getSettings } from "@/lib/billing-store";
import { Printer, Search, Trash2 } from "lucide-react";

export const Route = createFileRoute("/billing")({ component: BillingPage });

function BillingPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [companyName, setCompanyName] = useState("Tongao Electric Billing System");

  const refresh = async () => {
    const [bs, cs, s] = await Promise.all([getBills(), getCustomers(), getSettings()]);
    setBills(bs);
    setCustomers(Object.fromEntries(cs.map((c) => [c.id, c])));
    setCompanyName(s.company_name);
    const balPairs = await Promise.all(bs.map(async (b) => [b.id, await balanceOf(b.id)] as const));
    setBalances(Object.fromEntries(balPairs));
  };
  useEffect(() => { refresh(); }, []);

  const filtered = bills.filter((b) => {
    const s = q.toLowerCase().trim();
    if (!s) return true;
    const c = customers[b.customer_id];
    return (c?.name.toLowerCase().includes(s) ?? false) || b.customer_id.toLowerCase().includes(s) || b.billing_month.includes(s);
  });

  const printReceipt = (b: Bill) => {
    const c = customers[b.customer_id];
    const w = window.open("", "_blank", "width=420,height=640");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Receipt ${b.id}</title>
      <style>body{font-family:ui-sans-serif,system-ui;padding:20px;color:#111}
      h1{font-size:18px;margin:0 0 4px}h2{font-size:13px;margin:0 0 16px;color:#666;font-weight:400}
      table{width:100%;border-collapse:collapse;font-size:13px}td{padding:4px 0}
      .r{text-align:right}.tot{border-top:1px dashed #999;font-weight:700;font-size:16px;padding-top:8px}
      .b{border-bottom:1px dashed #999;padding-bottom:8px;margin-bottom:8px}</style></head><body>
      <h1>⚡ ${companyName}</h1><h2>Billing Receipt</h2>
      <div class="b"><b>Bill #:</b> ${b.id}<br><b>Month:</b> ${b.billing_month}<br><b>Due:</b> ${b.due_date}</div>
      <div class="b"><b>${c?.name ?? "—"}</b><br>${c?.address ?? ""}<br>${c?.contact ?? ""}</div>
      <table>
        <tr><td>Previous reading</td><td class="r">${b.previous_reading}</td></tr>
        <tr><td>Current reading</td><td class="r">${b.current_reading}</td></tr>
        <tr><td>Consumption</td><td class="r">${b.consumption} kWh</td></tr>
        <tr><td>Rate</td><td class="r">₱${Number(b.rate_per_kwh).toFixed(2)}/kWh</td></tr>
        <tr><td>Energy</td><td class="r">₱${(Number(b.consumption)*Number(b.rate_per_kwh)).toFixed(2)}</td></tr>
        <tr><td>Fixed charge</td><td class="r">₱${Number(b.fixed_charge).toFixed(2)}</td></tr>
        <tr><td class="tot">TOTAL</td><td class="r tot">₱${Number(b.total).toFixed(2)}</td></tr>
        <tr><td>Status</td><td class="r">${b.status.toUpperCase()}</td></tr>
        <tr><td>Balance</td><td class="r">₱${(balances[b.id] ?? 0).toFixed(2)}</td></tr>
      </table>
      <p style="text-align:center;margin-top:20px;font-size:11px;color:#666">Thank you!</p>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const remove = async (b: Bill) => {
    if (!confirm("Delete this bill and its payments?")) return;
    await deleteBill(b.id);
    await refresh();
  };

  return (
    <AppShell>
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Records</div>
        <h1 className="text-3xl font-bold">Billing</h1>
        <p className="text-muted-foreground">All issued bills</p>
      </div>

      <Card className="p-4 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by resident, ID, or YYYY-MM" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill ID</TableHead>
              <TableHead>Resident</TableHead>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">kWh</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-10">No bills yet</TableCell></TableRow>
            )}
            {filtered.map((b) => {
              const c = customers[b.customer_id];
              return (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs">{b.id.slice(0, 10)}</TableCell>
                  <TableCell>{c?.name ?? b.customer_id}</TableCell>
                  <TableCell>{b.billing_month}</TableCell>
                  <TableCell className="text-right">{b.consumption}</TableCell>
                  <TableCell className="text-right font-medium">{formatPHP(Number(b.total))}</TableCell>
                  <TableCell className="text-right">{formatPHP(balances[b.id] ?? 0)}</TableCell>
                  <TableCell>{b.due_date}</TableCell>
                  <TableCell>
                    <Badge variant={b.status === "paid" ? "default" : "destructive"}>{b.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => printReceipt(b)}><Printer className="h-4 w-4" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(b)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </AppShell>
  );
}
