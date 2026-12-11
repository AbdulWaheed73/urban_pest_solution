"use client";

import * as React from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/portal/format";
import { cn } from "@/lib/utils";

/** ISO "YYYY-MM-DD" -> local Date at midnight (no timezone shift). */
export function isoToDate(iso: string | undefined): Date | undefined {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}

/** Calendar-in-popover date input holding an ISO calendar date string. */
export function DatePickerField({
  id,
  value,
  onChange,
  invalid,
  disabledAfter,
  placeholder = "Pick a date",
}: {
  id: string;
  value: string | undefined;
  onChange: (iso: string) => void;
  invalid?: boolean;
  /** Dates after this ISO date cannot be picked. */
  disabledAfter?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = isoToDate(value);
  const after = isoToDate(disabledAfter);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-invalid={invalid}
            className={cn("w-full justify-start font-normal", !value && "text-muted-foreground")}
          />
        }
      >
        <CalendarIcon data-icon="inline-start" />
        {value ? formatDate(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={after ? { after } : undefined}
          onSelect={(d) => {
            if (!d) return;
            onChange(format(d, "yyyy-MM-dd"));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
