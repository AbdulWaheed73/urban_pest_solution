"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { FormDialog } from "@/components/portal/form-dialog";
import { useSaveSite } from "@/hooks/portal/use-sites";
import { ApiError } from "@/hooks/portal/use-list-query";
import {
  SITE_RADIUS_OPTIONS,
  siteSchema,
  type SiteDetail,
  type SiteFormValues,
} from "@/lib/portal/schemas/sites";

// Leaflet touches `window` on import: load the map in the browser only.
const SiteMap = dynamic(() => import("./site-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full rounded-lg sm:h-80" />,
});

const FORM_ID = "site-form";
const FIELD_NAMES = ["name", "address", "lat", "lng", "radiusM"] as const;
const RADIUS_ITEMS = SITE_RADIUS_OPTIONS.map((m) => ({ value: String(m), label: `${m} m` }));

type FormShape = { name: string; address: string; lat: string; lng: string; radiusM: string };

function defaultsFor(site?: SiteDetail): FormShape {
  return {
    name: site?.name ?? "",
    address: site?.address ?? "",
    lat: site ? String(site.lat) : "",
    lng: site ? String(site.lng) : "",
    radiusM: String(site?.radiusM ?? 50),
  };
}

/** Text inputs feed zod numbers; blank stays undefined so "required" fires. */
function toNumber(v: string): number | undefined {
  const t = v.trim();
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isNaN(n) ? undefined : n;
}

export function SiteFormDialog({
  open,
  onOpenChange,
  clientId,
  site,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  /** Present = edit mode. */
  site?: SiteDetail;
}) {
  const form = useForm<FormShape>({ defaultValues: defaultsFor(site) });
  const { control, register, handleSubmit, reset, setError, setValue, formState } = form;
  const mutation = useSaveSite(clientId, site?.id);

  React.useEffect(() => {
    if (open) reset(defaultsFor(site));
  }, [open, site, reset]);

  const [latText, lngText, radiusText] = useWatch({ control, name: ["lat", "lng", "radiusM"] });
  const lat = toNumber(latText);
  const lng = toNumber(lngText);
  const radius = toNumber(radiusText) ?? 50;
  const validPin = lat !== undefined && lng !== undefined && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const placePin = React.useCallback(
    (nextLat: number, nextLng: number) => {
      setValue("lat", String(nextLat), { shouldDirty: true, shouldValidate: formState.isSubmitted });
      setValue("lng", String(nextLng), { shouldDirty: true, shouldValidate: formState.isSubmitted });
    },
    [setValue, formState.isSubmitted],
  );

  const onSubmit = handleSubmit(async (raw) => {
    const parsed = siteSchema.safeParse({
      name: raw.name,
      address: raw.address,
      lat: toNumber(raw.lat),
      lng: toNumber(raw.lng),
      radiusM: toNumber(raw.radiusM),
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const name = issue.path[0];
        if (typeof name === "string" && (FIELD_NAMES as readonly string[]).includes(name)) {
          setError(name as (typeof FIELD_NAMES)[number], { type: "validation", message: issue.message });
        }
      }
      return;
    }
    try {
      await mutation.mutateAsync(parsed.data satisfies SiteFormValues);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        let mapped = false;
        for (const name of FIELD_NAMES) {
          const message = err.fields[name]?.[0];
          if (message) {
            setError(name, { type: "server", message });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      toast.error(err instanceof Error ? err.message : "Could not save site");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      size="lg"
      title={site ? "Edit site" : "Add site"}
      description="Click the map to drop the pin, or drag it. The circle is the check-in radius."
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {site ? "Save changes" : "Add site"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.name}>
            <FieldLabel htmlFor="site-name">Site name</FieldLabel>
            <Input id="site-name" autoComplete="off" aria-invalid={!!e.name} {...register("name")} />
            <FieldError errors={[e.name]} />
          </Field>
          <Field data-invalid={!!e.address}>
            <FieldLabel htmlFor="site-address">Address</FieldLabel>
            <Input id="site-address" autoComplete="off" aria-invalid={!!e.address} {...register("address")} />
            <FieldError errors={[e.address]} />
          </Field>
          <div className="space-y-2">
            {open && (
              <SiteMap lat={validPin ? lat : null} lng={validPin ? lng : null} radiusM={radius} onChange={placePin} />
            )}
            {!validPin && <p className="text-xs text-muted-foreground">No pin yet. Click the map to place one.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field data-invalid={!!e.lat}>
              <FieldLabel htmlFor="site-lat">Latitude</FieldLabel>
              <Input id="site-lat" inputMode="decimal" autoComplete="off" aria-invalid={!!e.lat} {...register("lat")} />
              <FieldError errors={[e.lat]} />
            </Field>
            <Field data-invalid={!!e.lng}>
              <FieldLabel htmlFor="site-lng">Longitude</FieldLabel>
              <Input id="site-lng" inputMode="decimal" autoComplete="off" aria-invalid={!!e.lng} {...register("lng")} />
              <FieldError errors={[e.lng]} />
            </Field>
            <Field data-invalid={!!e.radiusM}>
              <FieldLabel htmlFor="site-radius">Radius (m)</FieldLabel>
              <div className="flex gap-2">
                <Controller
                  control={control}
                  name="radiusM"
                  render={({ field }) => (
                    <Select
                      value={RADIUS_ITEMS.some((i) => i.value === field.value) ? field.value : null}
                      items={RADIUS_ITEMS}
                      onValueChange={(v) => field.onChange(v ?? "50")}
                    >
                      <SelectTrigger aria-label="Radius preset" className="w-24 shrink-0">
                        <SelectValue placeholder="Custom" />
                      </SelectTrigger>
                      <SelectContent>
                        {RADIUS_ITEMS.map((i) => (
                          <SelectItem key={i.value} value={i.value}>
                            {i.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Input
                  id="site-radius"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={!!e.radiusM}
                  {...register("radiusM")}
                />
              </div>
              <FieldDescription>20 to 500 m.</FieldDescription>
              <FieldError errors={[e.radiusM]} />
            </Field>
          </div>
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
