"use client";

import * as React from "react";
import { DownloadIcon, FileIcon, FileTextIcon, FileSpreadsheetIcon, ImageIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { DataTable } from "@/components/portal/data-table";
import { RowActions, actionsColumn, type RowActionItem } from "@/components/portal/data-table-column";
import type { PortalColumnDef } from "@/components/portal/data-table-types";
import { SectionCard } from "@/components/portal/section-card";
import { useDeleteDocument, useDocuments } from "@/hooks/portal/use-documents";
import { useTableState } from "@/hooks/portal/use-table-state";
import { toPkDate } from "@/lib/portal/dates";
import { formatBytes, formatDate } from "@/lib/portal/format";
import {
  documentKindFromMime,
  type DocumentItem,
  type DocumentKind,
  type DocumentOwnerType,
} from "@/lib/portal/schemas/documents";
import { DocumentUploader } from "./document-uploader";
import { RenameDocumentDialog } from "./rename-document-dialog";

export type { DocumentOwnerType };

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

function download(id: string) {
  window.open(`/api/portal/files/${id}`, "_blank", "noopener");
}

/** Owner-agnostic documents list + uploader. Used by the client page and (ticket A4) the employee page. */
export function DocumentsPanel({ ownerType, ownerId }: { ownerType: DocumentOwnerType; ownerId: string }) {
  const table = useTableState();
  const query = useDocuments(ownerType, ownerId, table);
  const remove = useDeleteDocument();
  const [renaming, setRenaming] = React.useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = React.useState<DocumentItem | null>(null);

  const actionItems = React.useCallback(
    (row: DocumentItem): RowActionItem[] => [
      { label: "Download", icon: <DownloadIcon />, onClick: () => download(row.id) },
      { label: "Rename", icon: <PencilIcon />, onClick: () => setRenaming(row) },
      { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setDeleting(row) },
    ],
    [],
  );

  const columns = React.useMemo<PortalColumnDef<DocumentItem>[]>(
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
        meta: { sortable: true, className: "tabular-nums" },
        cell: ({ row }) => formatBytes(row.original.sizeBytes),
      },
      {
        id: "createdAt",
        header: "Uploaded",
        accessorFn: (r) => r.createdAt,
        meta: { sortable: true },
        cell: ({ row }) => formatDate(toPkDate(row.original.createdAt)),
      },
      {
        id: "uploadedByEmail",
        header: "Uploaded by",
        accessorFn: (r) => r.uploadedByEmail,
        meta: { sortable: false },
        cell: ({ row }) => row.original.uploadedByEmail ?? <span className="text-muted-foreground">—</span>,
      },
      actionsColumn<DocumentItem>(actionItems),
    ],
    [actionItems],
  );

  return (
    <>
      <SectionCard title="Documents" description="Contracts, certificates and other files. 10 MB per file.">
        <div className="space-y-6">
          <DocumentUploader ownerType={ownerType} ownerId={ownerId} />
          <DataTable<DocumentItem>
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
              title: table.q ? "No matching documents" : "No documents yet",
              description: table.q ? "Try a different search." : "Upload a file above to get started.",
            }}
            getRowId={(r) => r.id}
            mobileCard={(r) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">
                      {KIND_ICON[documentKindFromMime(r.mime) ?? "pdf"]}
                    </span>
                    <p className="font-medium break-words">{r.title}</p>
                  </div>
                  <RowActions items={actionItems(r)} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <TypeBadge mime={r.mime} />
                  <span>{formatBytes(r.sizeBytes)}</span>
                  <span>{formatDate(toPkDate(r.createdAt))}</span>
                  {r.uploadedByEmail && <span className="break-all">{r.uploadedByEmail}</span>}
                </div>
              </div>
            )}
          />
        </div>
      </SectionCard>
      <RenameDocumentDialog document={renaming} onClose={() => setRenaming(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete document?"
        description={`"${deleting?.title ?? "This document"}" will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id);
        }}
      />
    </>
  );
}
