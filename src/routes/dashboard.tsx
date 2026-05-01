import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getBills, getCustomers, getPayments, getSettings, formatPHP } from "@/lib/billing-store";
import { Users, Wallet, AlertCircle, Gauge, Printer } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export const Route = createFileRoute("/dashboard")({ component: Dashboard });

type Activity = { type: "bill" | "payment" | "customer"; label: string; sub: string; amount?: string; at: string };

function Dashboard() {
  const [stats, setStats] = useState({
    customers: 0,
    revenue: 0,
    pending: 0,
    latestReadings: 0,
  });
  const [chart, setChart] = useState<{ month: string; revenue: number }[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);

  useEffect(() => {
    (async () => {
      const [customers, bills, payments] = await Promise.all([getCustomers(), getBills(), getPayments()]);
      const revenue = payments.reduce((s, p) => s + Number(p.amount), 0);
      const pending = bills
        .filter((b) => b.status === "unpaid")
        .reduce((s, b) => {
          const paid = payments.filter((p) => p.bill_id === b.id).reduce((x, p) => x + Number(p.amount), 0);
          return s + (Number(b.total) - paid);
        }, 0);

      // Latest readings = bills generated this month
      const thisMonth = new Date().toISOString().slice(0, 7);
      const latestReadings = bills.filter((b) => b.billing_month?.startsWith(thisMonth)).length;

      setStats({ customers: customers.length, revenue, pending, latestReadings });

      // Monthly revenue (last 7 months)
      const months: { month: string; key: string }[] = [];
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
          month: d.toLocaleString("en-US", { month: "short" }),
          key: d.toISOString().slice(0, 7),
        });
      }
      const data = months.map((m) => {
        const total = payments
          .filter((p) => (p.paid_at ?? "").startsWith(m.key))
          .reduce((s, p) => s + Number(p.amount), 0);
        return { month: m.month, revenue: Math.round(total) };
      });
      setChart(data);

      // Recent activity feed
      const cMap = new Map(customers.map((c) => [c.id, c.name]));
      const acts: Activity[] = [];
      payments.slice(0, 5).forEach((p) =>
        acts.push({
          type: "payment",
          label: "Payment Received",
          sub: cMap.get(p.customer_id) ?? p.customer_id,
          amount: "+" + formatPHP(Number(p.amount)),
          at: p.paid_at,
        }),
      );
      bills.slice(0, 5).forEach((b) =>
        acts.push({
          type: "bill",
          label: "Bill Generated",
          sub: cMap.get(b.customer_id) ?? b.customer_id,
          amount: formatPHP(Number(b.total)),
          at: b.created_at ?? b.billing_month,
        }),
      );
      customers.slice(-3).forEach((c) =>
        acts.push({
          type: "customer",
          label: "New Resident",
          sub: c.name,
          at: c.created_at ?? "",
        }),
      );
      acts.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
      setActivity(acts.slice(0, 6));
    })();
  }, []);

  const cards = [
    { label: "Total Consumers", value: stats.customers.toString(), sub: "Registered residents", icon: Users, accent: "primary" },
    { label: "Total Revenue", value: formatPHP(stats.revenue), sub: "Collected this year", icon: Wallet, accent: "primary" },
    { label: "Pending Collections", value: formatPHP(stats.pending), sub: "Outstanding balance", icon: AlertCircle, accent: "amber" },
    { label: "Latest Readings", value: stats.latestReadings.toString(), sub: "New readings this month", icon: Gauge, accent: "primary" },
  ];

  async function printMonthlySummary() {
    const [customers, bills, payments, settings] = await Promise.all([
      getCustomers(),
      getBills(),
      getPayments(),
      getSettings(),
    ]);
    const monthKey = new Date().toISOString().slice(0, 7);
    const monthLabel = new Date().toLocaleString("en-US", { month: "long", year: "numeric" });
    const monthBills = bills.filter((b) => b.billing_month?.startsWith(monthKey));
    const monthPayments = payments.filter((p) => (p.paid_at ?? "").startsWith(monthKey));
    const cMap = new Map(customers.map((c) => [c.id, c.name]));
    const totalBilled = monthBills.reduce((s, b) => s + Number(b.total), 0);
    const totalCollected = monthPayments.reduce((s, p) => s + Number(p.amount), 0);
    const totalKwh = monthBills.reduce((s, b) => s + Number(b.consumption), 0);
    const outstanding = bills
      .filter((b) => b.status === "unpaid")
      .reduce((s, b) => {
        const paid = payments.filter((p) => p.bill_id === b.id).reduce((x, p) => x + Number(p.amount), 0);
        return s + (Number(b.total) - paid);
      }, 0);

    const fmt = (n: number) =>
      "PHP " + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const billRows = monthBills
      .map(
        (b) => `<tr><td>${b.id}</td><td>${cMap.get(b.customer_id) ?? b.customer_id}</td><td style="text-align:right">${Number(b.consumption).toFixed(2)}</td><td style="text-align:right">${fmt(Number(b.total))}</td><td style="text-align:center">${b.status.toUpperCase()}</td></tr>`,
      )
      .join("");

    const payRows = monthPayments
      .map(
        (p) => `<tr><td>${new Date(p.paid_at).toLocaleDateString()}</td><td>${cMap.get(p.customer_id) ?? p.customer_id}</td><td>${p.bill_id}</td><td style="text-align:right">${fmt(Number(p.amount))}</td></tr>`,
      )
      .join("");

    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Monthly Summary - ${monthLabel}</title>
<style>
  *{box-sizing:border-box} body{font-family:'Courier New',monospace;color:#111;max-width:780px;margin:24px auto;padding:0 24px;}
  h1{font-size:20px;margin:0;text-align:center;letter-spacing:2px}
  .sub{text-align:center;font-size:12px;color:#555;margin-bottom:18px}
  .divider{border-top:2px dashed #333;margin:14px 0}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;font-size:13px}
  .grid b{display:inline-block;min-width:160px}
  table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
  th,td{border-bottom:1px solid #ccc;padding:6px 4px;text-align:left}
  th{background:#f4f4f4;text-transform:uppercase;font-size:10px;letter-spacing:1px}
  h2{font-size:14px;margin:18px 0 4px;letter-spacing:1px;text-transform:uppercase}
  .footer{margin-top:24px;text-align:center;font-size:11px;color:#666}
  .totals{margin-top:10px;padding:10px;border:2px solid #111;font-size:13px}
  .totals .row{display:flex;justify-content:space-between;padding:3px 0}
  .totals .grand{border-top:1px solid #111;margin-top:6px;padding-top:6px;font-weight:bold}
  @media print{body{margin:0}}
</style></head><body>
  <h1>${settings.company_name.toUpperCase()}</h1>
  <div class="sub">MONTHLY SUMMARY REPORT &middot; ${monthLabel}</div>
  <div class="divider"></div>
  <div class="grid">
    <div><b>Total Consumers:</b> ${customers.length}</div>
    <div><b>Bills This Month:</b> ${monthBills.length}</div>
    <div><b>Payments Received:</b> ${monthPayments.length}</div>
    <div><b>Total kWh Consumed:</b> ${totalKwh.toFixed(2)} kWh</div>
    <div><b>Rate per kWh:</b> ${fmt(Number(settings.rate_per_kwh))}</div>
    <div><b>Fixed Charge:</b> ${fmt(Number(settings.fixed_charge))}</div>
  </div>
  <div class="totals">
    <div class="row"><span>Total Billed</span><span>${fmt(totalBilled)}</span></div>
    <div class="row"><span>Total Collected</span><span>${fmt(totalCollected)}</span></div>
    <div class="row grand"><span>Outstanding Balance (all-time)</span><span>${fmt(outstanding)}</span></div>
  </div>
  <h2>Bills Issued (${monthBills.length})</h2>
  <table><thead><tr><th>Bill ID</th><th>Resident</th><th>kWh</th><th>Total</th><th>Status</th></tr></thead>
  <tbody>${billRows || `<tr><td colspan="5" style="text-align:center;padding:12px;color:#888">No bills this month</td></tr>`}</tbody></table>
  <h2>Payments Received (${monthPayments.length})</h2>
  <table><thead><tr><th>Date</th><th>Resident</th><th>Bill ID</th><th>Amount</th></tr></thead>
  <tbody>${payRows || `<tr><td colspan="4" style="text-align:center;padding:12px;color:#888">No payments this month</td></tr>`}</tbody></table>
  <div class="footer">Generated ${new Date().toLocaleString()} &middot; ${settings.company_name}</div>
  <script>window.onload=()=>{setTimeout(()=>window.print(),300)}</script>
</body></html>`;

    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) { alert("Please allow pop-ups to print the report."); return; }
    w.document.write(html);
    w.document.close();
  }

  return (
    <AppShell>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold italic" style={{ color: "var(--accent)" }}>
            Executive Dashboard
          </h1>
          <div className="text-sm text-muted-foreground">Overview of Barangay power distribution</div>
        </div>
        <Button onClick={printMonthlySummary} className="shadow-glow text-white" style={{ background: "var(--gradient-primary)" }}>
          <Printer className="h-4 w-4 mr-2" />
          Print Monthly Summary
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-5 border-border bg-card">
              <div className="flex items-start justify-between">
                <div className="text-xs font-medium text-muted-foreground">{c.label}</div>
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: c.accent === "amber" ? "color-mix(in oklab, var(--accent) 20%, transparent)" : "color-mix(in oklab, var(--primary) 20%, transparent)",
                    color: c.accent === "amber" ? "var(--accent)" : "var(--primary)",
                  }}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="text-3xl font-bold mt-3" style={{ color: c.accent === "amber" ? "var(--accent)" : "var(--primary)" }}>
                {c.value}
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">{c.sub}</div>
            </Card>
          );
        })}
      </div>

      {/* Chart + Activity */}
      <div className="grid gap-4 mt-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2 bg-card border-border">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Revenue Overview</h2>
            <p className="text-xs text-muted-foreground">Monthly collection performance</p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.32 0.04 250)" vertical={false} />
                <XAxis dataKey="month" stroke="oklch(0.7 0.03 240)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="oklch(0.7 0.03 240)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.22 0.035 250)",
                    border: "1px solid oklch(0.32 0.04 250)",
                    borderRadius: 8,
                    color: "oklch(0.97 0.01 240)",
                  }}
                  formatter={(v: number) => formatPHP(v)}
                />
                <Bar dataKey="revenue" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 bg-card border-border">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Recent Activity</h2>
            <p className="text-xs text-muted-foreground">Latest system transactions</p>
          </div>
          <div className="space-y-4">
            {activity.length === 0 && (
              <div className="text-sm text-muted-foreground">No activity yet.</div>
            )}
            {activity.map((a, i) => (
              <div key={i} className="flex items-start justify-between gap-3 pb-3 border-b border-border last:border-0">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{a.label}</div>
                  <div className="text-xs text-muted-foreground truncate">{a.sub}</div>
                </div>
                <div className="text-right shrink-0">
                  {a.amount && (
                    <div
                      className={`text-sm font-semibold ${a.type === "payment" ? "text-emerald-400" : ""}`}
                      style={a.type !== "payment" ? { color: "var(--accent)" } : undefined}
                    >
                      {a.amount}
                    </div>
                  )}
                  <div className="text-[10px] text-muted-foreground">
                    {a.at ? new Date(a.at).toLocaleDateString() : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
