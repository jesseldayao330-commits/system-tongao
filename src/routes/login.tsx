import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { isAuthed, login, getSettings } from "@/lib/billing-store";
import { Zap } from "lucide-react";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [hint, setHint] = useState<{ u: string; p: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthed()) navigate({ to: "/dashboard" });
    getSettings().then((s) => setHint({ u: s.admin_user, p: s.admin_pass }));
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const ok = await login(user, pass);
    setLoading(false);
    if (ok) navigate({ to: "/dashboard" });
    else setErr("Invalid username or password");
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 overflow-hidden bg-background">
      <div className="absolute inset-0 bg-circuit opacity-30" />
      <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full blur-3xl opacity-40" style={{ background: "var(--primary)" }} />
      <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full blur-3xl opacity-30" style={{ background: "var(--accent)" }} />

      <Card className="relative w-full max-w-md p-8 shadow-2xl border-2">
        <div className="flex flex-col items-center mb-6">
          <div className="h-16 w-16 rounded-2xl flex items-center justify-center text-white mb-4 shadow-glow animate-pulse-slow" style={{ background: "var(--gradient-primary)" }}>
            <Zap className="h-8 w-8" fill="currentColor" />
          </div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Barangay Tongao</div>
          <h1 className="text-2xl font-bold text-center mt-1">Electric Billing System</h1>
          <p className="text-sm text-muted-foreground mt-1">Admin sign in</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="u">Username</Label>
            <Input id="u" value={user} onChange={(e) => setUser(e.target.value)} autoFocus required />
          </div>
          <div>
            <Label htmlFor="p">Password</Label>
            <Input id="p" type="password" value={pass} onChange={(e) => setPass(e.target.value)} required />
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </Button>
          {hint && (
            <p className="text-xs text-muted-foreground text-center">
              Default: <code className="font-mono">{hint.u}</code> / <code className="font-mono">{hint.p}</code>
            </p>
          )}
        </form>
      </Card>
    </div>
  );
}
