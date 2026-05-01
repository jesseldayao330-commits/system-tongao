// Cloud-backed store for Tongao Electric Billing System.
// Persists data in Lovable Cloud so records are shared across all devices/users.
import { supabase } from "@/integrations/supabase/client";

export type Customer = {
  id: string;
  name: string;
  address: string;
  contact: string;
  created_at?: string;
};

export type Bill = {
  id: string;
  customer_id: string;
  billing_month: string;
  previous_reading: number;
  current_reading: number;
  consumption: number;
  rate_per_kwh: number;
  fixed_charge: number;
  total: number;
  due_date: string;
  status: "unpaid" | "paid";
  created_at?: string;
};

export type Payment = {
  id: string;
  bill_id: string;
  customer_id: string;
  amount: number;
  paid_at: string;
};

export type Settings = {
  id?: string;
  rate_per_kwh: number;
  fixed_charge: number;
  admin_user: string;
  admin_pass: string;
  company_name: string;
};

const SESSION_KEY = "tongao.session";

// ---------- Session (admin login still local for convenience) ----------
export async function login(user: string, pass: string): Promise<boolean> {
  const s = await getSettings();
  if (user === s.admin_user && pass === s.admin_pass) {
    if (typeof window !== "undefined") {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user, at: new Date().toISOString() }));
    }
    return true;
  }
  return false;
}
export function logout() {
  if (typeof window !== "undefined") localStorage.removeItem(SESSION_KEY);
}
export function isAuthed(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(SESSION_KEY);
}

// ---------- Settings ----------
export async function getSettings(): Promise<Settings> {
  const { data, error } = await supabase.from("app_settings").select("*").eq("id", "main").maybeSingle();
  if (error || !data) {
    return { rate_per_kwh: 12.5, fixed_charge: 25, admin_user: "admin", admin_pass: "admin123", company_name: "Tongao Electric Billing System" };
  }
  return data as Settings;
}
export async function saveSettings(s: Settings): Promise<void> {
  await supabase.from("app_settings").update({
    rate_per_kwh: s.rate_per_kwh,
    fixed_charge: s.fixed_charge,
    admin_user: s.admin_user,
    admin_pass: s.admin_pass,
    company_name: s.company_name,
    updated_at: new Date().toISOString(),
  }).eq("id", "main");
}

// ---------- Customers ----------
export async function getCustomers(): Promise<Customer[]> {
  const { data } = await supabase.from("customers").select("*").order("id");
  return (data ?? []) as Customer[];
}
export async function nextCustomerId(): Promise<string> {
  const list = await getCustomers();
  const max = list.reduce((m, c) => {
    const n = parseInt(c.id.replace(/\D/g, ""), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `C-${String(max + 1).padStart(4, "0")}`;
}
export async function saveCustomer(c: Customer): Promise<void> {
  await supabase.from("customers").upsert({
    id: c.id, name: c.name, address: c.address, contact: c.contact,
  });
}
export async function deleteCustomer(id: string): Promise<void> {
  await supabase.from("customers").delete().eq("id", id);
}
export async function findCustomer(id: string): Promise<Customer | undefined> {
  const { data } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  return (data ?? undefined) as Customer | undefined;
}

// ---------- Bills ----------
export async function getBills(): Promise<Bill[]> {
  const { data } = await supabase.from("bills").select("*").order("created_at", { ascending: false });
  return (data ?? []) as Bill[];
}
export async function saveBill(b: Bill): Promise<void> {
  await supabase.from("bills").upsert({
    id: b.id,
    customer_id: b.customer_id,
    billing_month: b.billing_month,
    previous_reading: b.previous_reading,
    current_reading: b.current_reading,
    consumption: b.consumption,
    rate_per_kwh: b.rate_per_kwh,
    fixed_charge: b.fixed_charge,
    total: b.total,
    due_date: b.due_date,
    status: b.status,
  });
}
export async function deleteBill(id: string): Promise<void> {
  await supabase.from("bills").delete().eq("id", id);
}
export async function lastReadingFor(customerId: string): Promise<number> {
  const { data } = await supabase
    .from("bills")
    .select("current_reading,billing_month")
    .eq("customer_id", customerId)
    .order("billing_month", { ascending: false })
    .limit(1);
  return data && data.length ? Number(data[0].current_reading) : 0;
}
export function computeBill(prev: number, curr: number, rate: number, fixed: number) {
  const consumption = Math.max(0, curr - prev);
  const total = consumption * rate + fixed;
  return { consumption, total: Math.round(total * 100) / 100 };
}

// ---------- Payments ----------
export async function getPayments(): Promise<Payment[]> {
  const { data } = await supabase.from("payments").select("*").order("paid_at", { ascending: false });
  return (data ?? []) as Payment[];
}
export async function recordPayment(p: Payment): Promise<void> {
  await supabase.from("payments").insert({
    id: p.id, bill_id: p.bill_id, customer_id: p.customer_id, amount: p.amount, paid_at: p.paid_at,
  });
  // mark bill paid if covered
  const { data: bill } = await supabase.from("bills").select("*").eq("id", p.bill_id).maybeSingle();
  if (bill) {
    const { data: pays } = await supabase.from("payments").select("amount").eq("bill_id", p.bill_id);
    const paid = (pays ?? []).reduce((s, x: any) => s + Number(x.amount), 0);
    if (paid >= Number(bill.total)) {
      await supabase.from("bills").update({ status: "paid" }).eq("id", p.bill_id);
    }
  }
}
export async function balanceOf(billId: string): Promise<number> {
  const { data: bill } = await supabase.from("bills").select("total").eq("id", billId).maybeSingle();
  if (!bill) return 0;
  const { data: pays } = await supabase.from("payments").select("amount").eq("bill_id", billId);
  const paid = (pays ?? []).reduce((s, x: any) => s + Number(x.amount), 0);
  return Math.max(0, Math.round((Number(bill.total) - paid) * 100) / 100);
}

// ---------- Helpers ----------
export function uid(prefix = ""): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
export function formatPHP(n: number): string {
  return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
