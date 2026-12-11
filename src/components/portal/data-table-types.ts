import { tableFeatures, type ColumnDef, type RowData } from "@tanstack/react-table";

/** Per-column extras read by DataTable. Sort key = column id. */
export interface PortalColumnMeta {
  className?: string;
  /** Defaults to true when the table has `onSortChange`. */
  sortable?: boolean;
}

/**
 * TanStack Table v9 core-only feature set: pagination and sorting are server-side
 * (driven by props), so no client row-model features are registered.
 */
export const portalTableFeatures = tableFeatures({ columnMeta: {} as PortalColumnMeta });

export type PortalColumnDef<T extends RowData> = ColumnDef<typeof portalTableFeatures, T>;
