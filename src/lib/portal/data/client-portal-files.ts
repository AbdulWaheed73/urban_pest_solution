import type { Db } from "../db";
import { getDb } from "../db";
import { HttpError } from "../http";
import type { DocumentItem } from "../schemas/documents";
import type { ClientBalance } from "../finance";
import type { ScheduleStatus } from "../finance";
import type { PaymentMethod } from "../schemas/finance";
import { listDocuments } from "./documents";
import { getClientFinance } from "./client-finance";

/** What a client sees of a document: no uploader, no owner ids. */
export interface ClientDocumentItem {
  id: string;
  title: string;
  mime: string;
  sizeBytes: number;
  createdAt: number;
}

export interface ClientScheduleView {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  paid: number;
  status: ScheduleStatus;
}

export interface ClientPaymentView {
  id: string;
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  reference: string | null;
}

export interface ClientFinanceView {
  balance: ClientBalance;
  schedules: ClientScheduleView[];
  payments: ClientPaymentView[];
}

const toClientDocument = (d: DocumentItem): ClientDocumentItem => ({
  id: d.id,
  title: d.title,
  mime: d.mime,
  sizeBytes: d.sizeBytes,
  createdAt: d.createdAt,
});

/** Owner is forced to (client, clientId) here; callers never choose it. */
export async function listClientDocuments(
  db: Db,
  clientId: string,
  params: { page: number; pageSize: number; q: string; sort: { key: string; dir: "asc" | "desc" } },
): Promise<{ items: ClientDocumentItem[]; total: number }> {
  const { items, total } = await listDocuments({ ...params, ownerType: "client", ownerId: clientId }, db);
  return { items: items.map(toClientDocument), total };
}

/** Delegates all arithmetic to `getClientFinance`; internal notes and ids are stripped. */
export async function getClientFinanceView(clientId: string, db: Db = getDb()): Promise<ClientFinanceView> {
  const f = await getClientFinance(clientId, db);
  if (!f) throw new HttpError(404, "not_found", "Client not found");
  return {
    balance: f.balance,
    schedules: f.schedules.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      dueDate: s.dueDate,
      paid: s.paid,
      status: s.status,
    })),
    payments: f.payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      paidOn: p.paidOn,
      method: p.method,
      reference: p.reference,
    })),
  };
}
