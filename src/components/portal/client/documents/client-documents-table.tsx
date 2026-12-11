"use client";

import * as React from "react";
import { DownloadIcon, FileIcon, FileSpreadsheetIcon, FileTextIcon, ImageIcon } from "lucide-react";
import { DataTable, type PortalColumnDef } from "@/components/portal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useClientDocuments } from "@/hooks/portal/use-client-files";
import { useTableState } from "@/hooks/portal/use-table-state";
import type { ClientDocumentItem } from "@/lib/portal/data/client-portal-files";
import { toPkDate } from "@/lib/portal/dates";
import { formatBytes, formatDate } from "@/lib/portal/format";
import { documentKindFromMime, type DocumentKind } from "@/lib/portal/schemas/documents";

const KIND_LABEL: Record<DocumentKind, string> = { pdf: "PDF", image: "Image", word: "Word", excel: "Excel" };
const KIND_ICON: Record<DocumentKind, React.ReactNode> = {
  pdf: <FileTextIcon />,
  image: <ImageIcon />,
  word: <FileTextIcon />,
  excel: <FileSpreadsheetIcon />,
};

function TypeBadge({ mime }: { mime: string }) {
  const kind = documentKindFromMime(mime);
  return <Badge variant="secondary">{kind ? KIND_LABEL[kind] : "File"}</Badge>;
}

function DownloadButton({ doc, className }: { doc: ClientDocumentItem; className?: string }) {
  return (
    <Button
      size="sm"
      variant="outline"
      className={className}
      aria-label={`Download ${doc.title}`}
      onClick={() => window.open(`/api/portal/files/${doc.id}`, "_blank", "noopener")}
    >
      <DownloadIcon data-icon="inline-start" />
      Download
    </Button>
  );
}

export function ClientDocumentsTable() {
  const table = useTableState();
  const query = useClientDocuments({ ...table, pageSize: table.pageSize });

  const columns = React.useMemo<PortalColumnDef<ClientDocumentItem>[]>(
    () => [
      {
        id: "title",
        header: "Title",
        accessorFn: (r) => r.title,
        meta: { sortable: true, className: "min-w-48" },
        cell: ({ row }) => <span className="font-medium break-words">{row.original.title}</span>,
      },
      {
        id: "type",
        header: "Type",
        accessorFn: (r) => r.mime,
        meta: { sortable: false },
        cell: ({ row }) => <TypeBadge mime={row.original.mime} />,
      },
      {
        id: "sizeBytes",
        header: "Size",
        accessorFn: (r) => r.sizeBytes,
        meta: { sortable: false, className: "tabular-nums" },
        cell: ({ row }) => formatBytes(row.original.sizeBytes),
      },
      {
        id: "createdAt",
        header: "Shared on",
        accessorFn: (r) => r.createdAt,
        meta: { sortable: true },
        cell: ({ row }) => formatDate(toPkDate(row.original.createdAt)),
      },
      {
        id: "download",
        header: () => <span className="sr-only">Download</span>,
        meta: { sortable: false, className: "text-right" },
        cell: ({ row }) => <DownloadButton doc={row.original} />,
      },
    ],
    [],
  );

  return (
    <DataTable<ClientDocumentItem>
      columns={columns}
      data={query.data?.items}
      total={query.data?.total ?? 0}
      page={table.page}
      pageSize={table.pageSize}
      onPageChange={table.setPage}
      onPageSizeChange={table.setPageSize}
      sort={table.sort ?? "-createdAt"}
      onSortChange={table.setSort}
      isLoading={query.isFetching}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      searchValue={table.searchInput}
      onSearchChange={table.setQ}
      searchPlaceholder="Search documents"
      emptyState={{
        icon: <FileIcon />,
        title: table.q ? "No matching documents" : "Nothing shared yet.",
        description: table.q ? "Try a different search." : "Contracts, certificates and reports will appear here.",
      }}
      getRowId={(r) => r.id}
      mobileCard={(r) => (
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{KIND_ICON[documentKindFromMime(r.mime) ?? "pdf"]}</span>
            <p className="min-w-0 font-medium break-words">{r.title}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <TypeBadge mime={r.mime} />
            <span>{formatBytes(r.sizeBytes)}</span>
            <span>Shared {formatDate(toPkDate(r.createdAt))}</span>
          </div>
          <DownloadButton doc={r} className="h-11 w-full" />
        </div>
      )}
    />
  );
}
