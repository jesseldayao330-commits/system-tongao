import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Customer, deleteCustomer, getCustomers, nextCustomerId, saveCustomer } from "@/lib/billing-store";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/customers")({ component: CustomersPage });

function CustomersPage() {
  const [list, setList] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [isNew, setIsNew] = useState(false);

  const refresh = async () => setList(await getCustomers());
  useEffect(() => { refresh(); }, []);

  const filtered = list.filter((c) => {
    const s = q.toLowerCase().trim();
    if (!s) return true;
    return c.name.toLowerCase().includes(s) || c.id.toLowerCase().includes(s) || c.address.toLowerCase().includes(s);
  });

  const openNew = async () => {
    const id = await nextCustomerId();
    setEditing({ id, name: "", address: "", contact: "" });
    setIsNew(true);
    setOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing({ ...c });
    setIsNew(false);
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) return toast.error("Name is required");
    await saveCustomer(editing);
    toast.success("Resident saved");
    setOpen(false);
    setEditing(null);
    await refresh();
  };

  const remove = async (c: Customer) => {
    if (!confirm(`Delete ${c.name}? This also removes their bills and payments.`)) return;
    await deleteCustomer(c.id);
    toast.success("Resident deleted");
    await refresh();
  };

  return (
    <AppShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold">Manage</div>
          <h1 className="text-3xl font-bold">Residents</h1>
          <p className="text-muted-foreground">All registered customers</p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" />Add Resident</Button>
      </div>

      <Card className="p-4 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name, ID, or address" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-10">No residents yet</TableCell></TableRow>
            )}
            {filtered.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.id}</TableCell>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.address}</TableCell>
                <TableCell>{c.contact}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(c)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{isNew ? "Add Resident" : "Edit Resident"}</DialogTitle></DialogHeader>
          {editing && (
            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label>Customer ID</Label>
                <Input value={editing.id} disabled />
              </div>
              <div>
                <Label>Name *</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
              </div>
              <div>
                <Label>Address</Label>
                <Input value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} />
              </div>
              <div>
                <Label>Contact Number</Label>
                <Input value={editing.contact} onChange={(e) => setEditing({ ...editing, contact: e.target.value })} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit">Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
