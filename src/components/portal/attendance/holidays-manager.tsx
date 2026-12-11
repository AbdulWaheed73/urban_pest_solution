"use client";

import * as React from "react";
import { CalendarDaysIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  DataTable,
  PageHeader,
  actionsColumn,
  dateColumn,
  textColumn,
  type PortalColumnDef,
} from "@/components/portal";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { FormDialog } from "@/components/portal/form-dialog";
import { DateField } from "@/components/portal/employees/date-field";
import { useDeleteHoliday, useHolidays, useSaveHoliday } from "@/hooks/portal/use-attendance";
import { ApiError } from "@/hooks/portal/use-list-query";
import { todayPk } from "@/lib/portal/dates";
import { formatDate } from "@/lib/portal/format";
import { isRealIsoDate } from "@/lib/portal/schemas/attendance";
import type { HolidayRow } from "@/lib/portal/schemas/attendance";

const WEEKDAY_FMT = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const weekdayOf = (iso: string) => WEEKDAY_FMT.format(new Date(`${iso}T00:00:00Z`));

export function HolidaysManager() {
  const thisYear = Number(todayPk().slice(0, 4));
  const [year, setYear] = React.useState(thisYear);
  const [addOpen, setAddOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<HolidayRow | null>(null);
  const query = useHolidays(year);
  const del = useDeleteHoliday();

  const years = Array.from({ length: 7 }, (_, i) => thisYear - 2 + i);
  const yearItems = years.map((y) => ({ value: String(y), label: String(y) }));

  const columns = React.useMemo<PortalColumnDef<HolidayRow>[]>(
    () => [
      dateColumn<HolidayRow>("date", "Date", { sortable: false }),
      {
        id: "weekday",
        header: "Weekday",
        accessorFn: (r) => weekdayOf(r.date),
        meta: { sortable: false },
        cell: ({ row }) => weekdayOf(row.original.date),
      },
      textColumn<HolidayRow>("name", "Name", { sortable: false }),
      actionsColumn<HolidayRow>((row) => [
        { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setDeleting(row) },
      ]),
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Public holidays"
        description="Holidays are paid days off. A holiday overrides any visit on that date, except manual overrides."
        actions={
          <>
            <Select items={yearItems} value={String(year)} onValueChange={(v) => v && setYear(Number(v))}>
              <SelectTrigger aria-label="Year" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearItems.map((y) => (
                  <SelectItem key={y.value} value={y.value}>
                    {y.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => setAddOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add holiday
            </Button>
          </>
        }
      />
      <DataTable<HolidayRow>
        columns={columns}
        data={query.data?.items}
        total={query.data?.items.length ?? 0}
        page={1}
        pageSize={100}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        getRowId={(r) => r.date}
        emptyState={{
          icon: <CalendarDaysIcon />,
          title: `No holidays in ${year}`,
          description: "Add public holidays so they are paid and never counted as absences.",
        }}
        mobileCard={(r) => (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{r.name}</p>
              <p className="text-sm text-muted-foreground">
                {formatDate(r.date)}, {weekdayOf(r.date)}
              </p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Delete ${r.name}`} onClick={() => setDeleting(r)}>
              <Trash2Icon />
            </Button>
          </div>
        )}
      />
      {addOpen && <AddHolidayDialog defaultYear={year} onClose={() => setAddOpen(false)} />}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this holiday?"
        description={
          deleting
            ? `${deleting.name} (${formatDate(deleting.date)}) will be removed and attendance for that date re-derived for every employee.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await del.mutateAsync(deleting.date);
        }}
      />
    </div>
  );
}

function AddHolidayDialog({ defaultYear, onClose }: { defaultYear: number; onClose: () => void }) {
  const [date, setDate] = React.useState(`${defaultYear}-01-01`);
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const save = useSaveHoliday();

  async function submit() {
    if (!isRealIsoDate(date)) return setError("Pick a valid date (YYYY-MM-DD)");
    if (!name.trim()) return setError("Name is required");
    setError(null);
    try {
      await save.mutateAsync({ date, name: name.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save holiday");
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add holiday"
      description="Adding a date that already exists renames it."
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={save.isPending} onClick={() => void submit()}>
            {save.isPending && <Spinner />}
            Save holiday
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="holiday-date">Date</Label>
          <DateField id="holiday-date" value={date} onChange={setDate} invalid={!!error && !isRealIsoDate(date)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="holiday-name">Name</Label>
          <Input
            id="holiday-name"
            value={name}
            maxLength={120}
            placeholder="e.g. Eid ul Fitr"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
