"use client";

import * as React from "react";
import { ChevronsUpDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useEmployeeOptions, useSiteOptions } from "@/hooks/portal/use-assignments";
import type { SiteOption } from "@/lib/portal/schemas/assignments";
import { cn } from "@/lib/utils";
import { PersonAvatar, type PersonLike } from "./assignment-parts";

function useDebounced(value: string, ms = 250): string {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

interface PickerShellProps<T> {
  id: string;
  placeholder: string;
  searchPlaceholder: string;
  value: T | null;
  disabled?: boolean;
  invalid?: boolean;
  renderValue: (v: T) => React.ReactNode;
  renderOption: (v: T) => React.ReactNode;
  options: T[] | undefined;
  loading: boolean;
  getId: (v: T) => string;
  onSearch: (q: string) => void;
  onOpenChange: (open: boolean) => void;
  onChange: (v: T) => void;
  emptyText: string;
}

function PickerShell<T>(p: PickerShellProps<T>) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        p.onOpenChange(next);
        if (!next) p.onSearch("");
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={p.id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={p.invalid}
            disabled={p.disabled}
            className={cn("h-auto min-h-9 w-full justify-between py-1.5 font-normal", !p.value && "text-muted-foreground")}
          />
        }
      >
        <span className="min-w-0 flex-1 text-left">{p.value ? p.renderValue(p.value) : p.placeholder}</span>
        <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-72 p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder={p.searchPlaceholder} onValueChange={p.onSearch} />
          <CommandList>
            {!p.loading && <CommandEmpty>{p.emptyText}</CommandEmpty>}
            {p.loading && !p.options?.length && (
              <div className="py-6 text-center text-sm text-muted-foreground">Searching…</div>
            )}
            <CommandGroup>
              {p.options?.map((o) => (
                <CommandItem
                  key={p.getId(o)}
                  value={p.getId(o)}
                  data-checked={p.value !== null && p.getId(p.value) === p.getId(o)}
                  onSelect={() => {
                    p.onChange(o);
                    setOpen(false);
                    p.onOpenChange(false);
                    p.onSearch("");
                  }}
                >
                  {p.renderOption(o)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function PersonLine({ person }: { person: PersonLike }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <PersonAvatar person={person} className="size-7" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{person.fullName}</span>
        {person.designation && <span className="block truncate text-xs text-muted-foreground">{person.designation}</span>}
      </span>
    </span>
  );
}

function SiteLine({ site }: { site: SiteOption }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium">{site.name}</span>
      <span className="block truncate text-xs text-muted-foreground">{site.client.name}</span>
    </span>
  );
}

export function EmployeePicker({
  id,
  value,
  onChange,
  disabled,
  invalid,
}: {
  id: string;
  value: PersonLike | null;
  onChange: (v: PersonLike) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const q = useDebounced(search);
  const query = useEmployeeOptions(q, open);
  const options = React.useMemo<PersonLike[] | undefined>(
    () =>
      query.data?.map((e) => ({ id: e.id, fullName: e.fullName, photoKey: e.photoKey, designation: e.designation })),
    [query.data],
  );
  return (
    <PickerShell<PersonLike>
      id={id}
      placeholder="Select an employee"
      searchPlaceholder="Search by name, phone or designation"
      value={value}
      disabled={disabled}
      invalid={invalid}
      renderValue={(v) => <PersonLine person={v} />}
      renderOption={(v) => <PersonLine person={v} />}
      options={options}
      loading={query.isFetching}
      getId={(v) => v.id}
      onSearch={setSearch}
      onOpenChange={setOpen}
      onChange={onChange}
      emptyText="No active employees found."
    />
  );
}

export function SitePicker({
  id,
  value,
  onChange,
  disabled,
  invalid,
  clientId,
}: {
  id: string;
  value: SiteOption | null;
  onChange: (v: SiteOption) => void;
  disabled?: boolean;
  invalid?: boolean;
  /** Restrict the list to one client's sites. */
  clientId?: string;
}) {
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const q = useDebounced(search);
  const query = useSiteOptions(q, clientId, open);
  return (
    <PickerShell<SiteOption>
      id={id}
      placeholder="Select a site"
      searchPlaceholder="Search by site or client name"
      value={value}
      disabled={disabled}
      invalid={invalid}
      renderValue={(v) => <SiteLine site={v} />}
      renderOption={(v) => <SiteLine site={v} />}
      options={query.data}
      loading={query.isFetching}
      getId={(v) => v.id}
      onSearch={setSearch}
      onOpenChange={setOpen}
      onChange={onChange}
      emptyText="No active sites found."
    />
  );
}
