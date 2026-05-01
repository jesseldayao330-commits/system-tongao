import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bill, Customer, computeBill, formatPHP, getCustomers, getSettings, lastReadingFor, saveBill, uid } from "@/lib/billing-store";
import { toast } from "sonner";
import { Zap } from "lucide-react";

export const Route = createFileRoute("/readings")({ component: ReadingsPage });

function ReadingsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [prev, setPrev] = useState(0);
  const [curr, setCurr] = useState(0);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rate, setRate] = useState(12.5);
  const [fixed, setFixed] = useState(25);

  useEffect(() => {
    (async () => {
      const [cs, s] = await Promise.all([getCustomers(), getSettings()]);
      setCustomers(cs);
      setRate(Number(s.rate_per_kwh));
      setFixed(Number(s.fixed_charge));
    })();
  }, []);

  useEffect(() => {
    if (customerId) lastReadingFor(customerId).then(setPrev);
  }, [customerId]);

  const result = useMemo(() => computeBill(prev, curr, rate, fixed), [prev, curr, rate, fixed]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return toast.error("Select a resident");
    if (curr < prev) return toast.error("Current reading must be ≥ previous reading");
    const due = new Date(month + "-15");
    due.setMonth(due.getMonth() + 1);
    const bill: Bill = {
      id: uid("B-"),
      customer_id: customerId,
      billing_month: month,
      previous_reading: prev,
      current_reading: curr,
      consumption: result.consumption,
      rate_per_kwh: rate,
      fixed_charge: fixed,
      total: result.total,
      due_date: due.toISOString().slice(0, 10),
      status: "unpaid",
    };
    await saveBill(bill);
    toast.success("Bill generated");
    setCurr(0);
  };

  return (
    <AppShell>
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Input</div>
        <h1 className="text-3xl font-bold">Meter Readings</h1>
        <p className="text-muted-foreground">Record readings and auto-generate the bill</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label>Resident</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger><SelectValue placeholder="Select resident" /></SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.id} — {c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Billing Month</Label>
                <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
              </div>
              <div>
                <Label>Rate per kWh (₱)</Label>
                <Input type="number" step="0.01" value={rate} onChange={(e) => setRate(parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <Label>Previous Reading</Label>
                <Input type="number" value={prev} onChange={(e) => setPrev(parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <Label>Current Reading</Label>
                <Input type="number" value={curr} onChange={(e) => setCurr(parseFloat(e.target.value) || 0)} />
              </div>
              <div className="col-span-2">
                <Label>Fixed Charge (₱)</Label>
                <Input type="number" step="0.01" value={fixed} onChange={(e) => setFixed(parseFloat(e.target.value) || 0)} />
              </div>
            </div>
            <Button type="submit" className="w-full">Compute & Save Bill</Button>
          </form>
        </Card>

        <Card className="p-6 relative overflow-hidden border-2 text-white" style={{ background: "var(--gradient-dark)" }}>
          <div className="absolute inset-0 bg-circuit opacity-20" />
          <div className="relative">
            <div className="flex items-center gap-2 text-amber-300">
              <Zap className="h-4 w-4" fill="currentColor" />
              <div className="text-[10px] uppercase tracking-[0.3em] font-bold">Computed Bill</div>
            </div>
            <div className="mt-4 space-y-2">
              <Row label="Consumption" value={`${result.consumption} kWh`} />
              <Row label="Energy charge" value={formatPHP(result.consumption * rate)} />
              <Row label="Fixed charge" value={formatPHP(fixed)} />
              <div className="h-px bg-white/20 my-3" />
              <div className="flex items-end justify-between">
                <span className="text-sm opacity-80">Total Amount</span>
                <span className="text-4xl font-bold text-amber-300">{formatPHP(result.total)}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="opacity-80">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
