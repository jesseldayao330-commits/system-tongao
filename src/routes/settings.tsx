import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings, getSettings, saveSettings } from "@/lib/billing-store";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);

  useEffect(() => {
    getSettings().then(setS);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!s) return;
    await saveSettings(s);
    toast.success("Settings saved");
  };

  if (!s) return <AppShell><div>Loading...</div></AppShell>;

  return (
    <AppShell>
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Configure</div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure rates and admin access</p>
      </div>

      <Card className="p-6 max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>Company Name</Label>
            <Input value={s.company_name} onChange={(e) => setS({ ...s, company_name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Default Rate per kWh (₱)</Label>
              <Input type="number" step="0.01" value={s.rate_per_kwh} onChange={(e) => setS({ ...s, rate_per_kwh: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <Label>Default Fixed Charge (₱)</Label>
              <Input type="number" step="0.01" value={s.fixed_charge} onChange={(e) => setS({ ...s, fixed_charge: parseFloat(e.target.value) || 0 })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Admin Username</Label>
              <Input value={s.admin_user} onChange={(e) => setS({ ...s, admin_user: e.target.value })} />
            </div>
            <div>
              <Label>Admin Password</Label>
              <Input value={s.admin_pass} onChange={(e) => setS({ ...s, admin_pass: e.target.value })} />
            </div>
          </div>
          <Button type="submit">Save Settings</Button>
        </form>
      </Card>
    </AppShell>
  );
}
