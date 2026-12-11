"use client";

import * as React from "react";
import { PencilIcon, PlusIcon, Trash2Icon, UsersIcon, WalletIcon, MapPinIcon, ClockIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  CardGridSkeleton,
  ConfirmDialog,
  DataTable,
  DetailSkeleton,
  EmptyState,
  FormDialog,
  FormSkeleton,
  PageHeader,
  type PortalColumnDef,
  PhotoStamp,
  RowActions,
  SectionCard,
  StatCard,
  TableSkeleton,
  actionsColumn,
  badgeColumn,
  dateColumn,
  moneyColumn,
  textColumn,
} from "@/components/portal";
import { formatPKR } from "@/lib/portal/format";
import { toggleSort } from "@/hooks/portal/table-state";

interface FakeClient {
  id: string;
  name: string;
  city: string;
  status: "active" | "paused" | "ended";
  balance: number;
  joinedOn: string;
}

const CITIES = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Multan"];
const STATUSES: FakeClient["status"][] = ["active", "paused", "ended"];
const FAKE: FakeClient[] = Array.from({ length: 134 }, (_, i) => ({
  id: `c${i + 1}`,
  name: `Client ${String(i + 1).padStart(3, "0")} ${["Foods", "Textiles", "Mall", "Hospital", "Hotel"][i % 5]}`,
  city: CITIES[i % CITIES.length],
  status: STATUSES[(i * 7) % 3],
  balance: ((i * 7919) % 250) * 1000,
  joinedOn: `20${20 + (i % 6)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
}));

const STATUS_BADGE = {
  active: { label: "Active", variant: "default" as const, className: "bg-forest text-white" },
  paused: { label: "Paused", variant: "secondary" as const },
  ended: { label: "Ended", variant: "outline" as const },
};

const STAMP_TIME = 1764300000000;

type Sim = "ok" | "loading" | "error";

export function KitchenSink() {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [formOpen, setFormOpen] = React.useState(false);
  const [formName, setFormName] = React.useState("");
  const [formTouched, setFormTouched] = React.useState(false);

  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<string | null>(null);
  const [sim, setSim] = React.useState<Sim>("ok");
  const [empty, setEmpty] = React.useState(false);

  const filtered = React.useMemo(() => {
    if (empty) return [];
    const needle = q.trim().toLowerCase();
    let rows = needle ? FAKE.filter((r) => `${r.name} ${r.city}`.toLowerCase().includes(needle)) : FAKE;
    if (sort) {
      const desc = sort.startsWith("-");
      const key = (desc ? sort.slice(1) : sort) as keyof FakeClient;
      rows = [...rows].sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        const c = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
        return desc ? -c : c;
      });
    }
    return rows;
  }, [q, sort, empty]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns = React.useMemo<PortalColumnDef<FakeClient>[]>(
    () => [
      textColumn<FakeClient>("name", "Name"),
      textColumn<FakeClient>("city", "City"),
      badgeColumn<FakeClient>("status", "Status", STATUS_BADGE),
      dateColumn<FakeClient>("joinedOn", "Joined"),
      moneyColumn<FakeClient>("balance", "Balance"),
      actionsColumn<FakeClient>((row) => [
        { label: "Edit", icon: <PencilIcon />, onClick: () => toast(`Edit ${row.name}`) },
        { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setConfirmOpen(true) },
      ]),
    ],
    [],
  );

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Kitchen sink"
        description="Every portal design-system block. Dev only; returns 404 in production."
        breadcrumbs={[{ label: "Portal", href: "/" }, { label: "Dev" }, { label: "Kitchen sink" }]}
        actions={
          <>
            <Button variant="outline">Secondary</Button>
            <Button>
              <PlusIcon data-icon="inline-start" />
              Primary action
            </Button>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active clients" value="42" icon={<UsersIcon />} trend={{ value: 8, label: "vs last month" }} />
        <StatCard label="Receivables" value={formatPKR(1250000)} icon={<WalletIcon />} hint="3 overdue" />
        <StatCard label="Sites covered" value="118" icon={<MapPinIcon />} trend={{ value: -3, label: "vs last month" }} />
        <StatCard label="On-time rate" value="96%" icon={<ClockIcon />} loading />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Section card"
          description="Grouped content with header actions."
          actions={<Button size="sm" variant="outline">Action</Button>}
        >
          <p className="text-sm text-muted-foreground">Body content goes here.</p>
        </SectionCard>
        <SectionCard title="Dialogs" description="Confirm (destructive) and form dialog.">
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
              Open confirm
            </Button>
            <Button onClick={() => setFormOpen(true)}>Open form dialog</Button>
          </div>
        </SectionCard>
      </div>

      <EmptyState
        icon={<UsersIcon />}
        title="No clients yet"
        description="Create your first client to get started."
        action={<Button>Add client</Button>}
      />

      <SectionCard title="Photo stamp">
        <div className="max-w-xs">
          <PhotoStamp
            src="/icon-512.png"
            alt="Placeholder check-in photo"
            site="Main Gate, Karachi"
            employee="Ali Raza"
            timeMs={STAMP_TIME}
            verdict="verified"
          />
        </div>
      </SectionCard>

      <SectionCard title="Skeletons">
        <div className="space-y-6">
          <TableSkeleton rows={3} cols={4} />
          <CardGridSkeleton count={3} />
          <FormSkeleton fields={2} />
          <DetailSkeleton />
        </div>
      </SectionCard>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-lg font-semibold">DataTable (134 fake rows)</h2>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {(["ok", "loading", "error"] as Sim[]).map((s) => (
              <Button key={s} size="sm" variant={sim === s ? "default" : "outline"} onClick={() => setSim(s)}>
                {s}
              </Button>
            ))}
            <Button size="sm" variant={empty ? "default" : "outline"} onClick={() => setEmpty((v) => !v)}>
              empty
            </Button>
          </div>
        </div>
        <DataTable<FakeClient>
          columns={columns}
          data={sim === "loading" ? undefined : pageRows}
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          sort={sort}
          onSortChange={(key) => {
            setSort((cur) => toggleSort(cur, key));
            setPage(1);
          }}
          isLoading={sim === "loading"}
          isError={sim === "error"}
          onRetry={() => setSim("ok")}
          searchValue={q}
          onSearchChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          searchPlaceholder="Search clients"
          toolbar={<Button variant="outline">Filters</Button>}
          emptyState={{
            title: "No clients yet",
            description: "Create your first client to get started.",
            action: <Button>Add client</Button>,
          }}
          getRowId={(r) => r.id}
          onRowClick={(r) => toast(`Open ${r.name}`)}
          mobileCard={(r) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.city}</p>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <RowActions
                    items={[
                      { label: "Edit", icon: <PencilIcon />, onClick: () => toast(`Edit ${r.name}`) },
                      { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setConfirmOpen(true) },
                    ]}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="capitalize">{r.status}</span>
                <span className="tabular-nums">{formatPKR(r.balance)}</span>
              </div>
            </div>
          )}
        />
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete client?"
        description="This cannot be undone. The client and its sites will be removed."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await new Promise((r) => setTimeout(r, 600));
          toast.success("Deleted (fake)");
        }}
      />

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Add client"
        description="Two fields, for layout checking."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setFormTouched(true);
                if (formName.trim()) {
                  toast.success("Saved (fake)");
                  setFormOpen(false);
                }
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field data-invalid={formTouched && !formName.trim()}>
            <FieldLabel htmlFor="ks-name">Name</FieldLabel>
            <Input id="ks-name" value={formName} onChange={(e) => setFormName(e.target.value)} />
            {formTouched && !formName.trim() && <FieldError>Name is required</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="ks-city">City</FieldLabel>
            <Input id="ks-city" placeholder="Karachi" />
          </Field>
        </div>
      </FormDialog>
    </div>
  );
}
