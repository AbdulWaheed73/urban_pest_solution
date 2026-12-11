import { BanknoteIcon, CalendarClockIcon, ReceiptIcon, WalletIcon } from "lucide-react";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/portal";
import { ClientStatusBadge } from "@/components/portal/client/payments/client-status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { siteConfig } from "@/data/site-config";
import { requireUser } from "@/lib/portal/auth";
import { getClientFinanceView } from "@/lib/portal/data/client-portal-files";
import { getDb } from "@/lib/portal/db";
import { formatDate, formatPKR } from "@/lib/portal/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/portal/schemas/finance";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dash = <span className="text-muted-foreground">—</span>;

export default async function ClientPaymentsPage() {
  const user = await requireUser("client");
  const { balance, schedules, payments } = user.clientId
    ? await getClientFinanceView(user.clientId, getDb())
    : { balance: null, schedules: [], payments: [] };

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" description="Your agreed schedule and payments received." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total agreed" value={formatPKR(balance?.totalDue ?? 0)} icon={<ReceiptIcon />} />
        <StatCard label="Paid" value={formatPKR(balance?.totalPaid ?? 0)} icon={<BanknoteIcon />} />
        <StatCard
          label="Outstanding"
          value={formatPKR(balance?.outstanding ?? 0)}
          icon={<WalletIcon />}
          hint={balance?.nextDue ? `Next: ${formatPKR(balance.nextDue.amount)} due ${formatDate(balance.nextDue.date)}` : undefined}
        />
        <StatCard
          label="Overdue"
          value={<span className={cn((balance?.overdueAmount ?? 0) > 0 && "text-destructive")}>{formatPKR(balance?.overdueAmount ?? 0)}</span>}
          icon={<CalendarClockIcon />}
          hint={balance && balance.overdueCount > 0 ? `${balance.overdueCount} overdue ${balance.overdueCount === 1 ? "payment" : "payments"}` : "Nothing overdue"}
        />
      </div>

      <SectionCard title="Payment schedule">
        {schedules.length === 0 ? (
          <EmptyState icon={<CalendarClockIcon />} title="No payment schedule yet" description="Your agreed instalments will appear here." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="max-w-72 truncate font-medium">{s.title}</TableCell>
                      <TableCell className={cn(s.status === "overdue" && "text-destructive")}>{formatDate(s.dueDate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(s.amount)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(s.paid)}</TableCell>
                      <TableCell>
                        <ClientStatusBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {schedules.map((s) => (
                <li key={s.id} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{s.title}</p>
                      <p className={cn("text-xs text-muted-foreground", s.status === "overdue" && "text-destructive")}>
                        Due {formatDate(s.dueDate)}
                      </p>
                    </div>
                    <ClientStatusBadge status={s.status} />
                  </div>
                  <p className="text-sm tabular-nums">
                    {formatPKR(s.paid)} <span className="text-muted-foreground">of {formatPKR(s.amount)}</span>
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <SectionCard title="Payments received">
        {payments.length === 0 ? (
          <EmptyState icon={<BanknoteIcon />} title="No payments yet" description="Payments we receive from you will be listed here." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{formatDate(p.paidOn)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(p.amount)}</TableCell>
                      <TableCell>{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
                      <TableCell className="max-w-56 truncate">{p.reference ?? dash}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="font-medium tabular-nums">{formatPKR(p.amount)}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(p.paidOn)}</p>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    <p>{PAYMENT_METHOD_LABELS[p.method]}</p>
                    {p.reference && <p className="max-w-40 truncate text-xs">{p.reference}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <p className="text-sm text-muted-foreground">
        Questions about an amount? Contact us at{" "}
        <a href={`tel:${siteConfig.phone.replace(/\s+/g, "")}`} className="font-medium text-foreground underline underline-offset-4">
          {siteConfig.phone}
        </a>
        .
      </p>
    </div>
  );
}
