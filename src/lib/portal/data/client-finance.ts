import { and, asc, desc, eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { buildReceivablesOrder, buildReceivablesWhere, outstandingExpr, receivableExpr } from "../client-finance-query";
import { getDb, type Db } from "../db";
import { todayPk } from "../dates";
import { clientBalance, paidBySchedule, scheduleStatus } from "../finance";
import { HttpError } from "../http";
import { clientPaymentSchedules, clientPayments, clients } from "../schema/clients";
import type {
  ClientFinance,
  PaymentFormValues,
  PaymentItem,
  ReceivableRow,
  ReceivablesFilter,
  ReceivablesSummary,
  ScheduleFormValues,
  ScheduleItem,
} from "../schemas/finance";

type Actor = { id: string };

const LIMIT = 500;

const scheduleColumns = {
  id: clientPaymentSchedules.id,
  clientId: clientPaymentSchedules.clientId,
  title: clientPaymentSchedules.title,
  amount: clientPaymentSchedules.amount,
  dueDate: clientPaymentSchedules.dueDate,
  status: clientPaymentSchedules.status,
  notes: clientPaymentSchedules.notes,
  createdAt: clientPaymentSchedules.createdAt,
};

const paymentColumns = {
  id: clientPayments.id,
  clientId: clientPayments.clientId,
  scheduleId: clientPayments.scheduleId,
  scheduleTitle: clientPaymentSchedules.title,
  amount: clientPayments.amount,
  paidOn: clientPayments.paidOn,
  method: clientPayments.method,
  reference: clientPayments.reference,
  note: clientPayments.note,
  createdAt: clientPayments.createdAt,
};

async function clientExists(clientId: string, db: Db): Promise<boolean> {
  const rows = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).limit(1);
  return rows.length > 0;
}

function listPayments(clientId: string, db: Db): Promise<PaymentItem[]> {
  return db
    .select(paymentColumns)
    .from(clientPayments)
    .leftJoin(clientPaymentSchedules, eq(clientPayments.scheduleId, clientPaymentSchedules.id))
    .where(eq(clientPayments.clientId, clientId))
    .orderBy(desc(clientPayments.paidOn), desc(clientPayments.createdAt), asc(clientPayments.id))
    .limit(LIMIT);
}

/**
 * Persists `scheduleStatus` for every schedule of a client (stored status feeds the receivables
 * SQL). Returns how many rows changed. The daily cron calls this per client for overdue flips.
 */
export async function recomputeScheduleStatuses(
  db: Db,
  clientId: string,
  today: string = todayPk(),
): Promise<number> {
  const [schedules, paidRows] = await Promise.all([
    db.select(scheduleColumns).from(clientPaymentSchedules).where(eq(clientPaymentSchedules.clientId, clientId)),
    db
      .select({ scheduleId: clientPayments.scheduleId, total: sql<number>`sum(${clientPayments.amount})`.mapWith(Number) })
      .from(clientPayments)
      .where(and(eq(clientPayments.clientId, clientId), sql`${clientPayments.scheduleId} is not null`))
      .groupBy(clientPayments.scheduleId),
  ]);
  const paid = new Map(paidRows.map((r) => [r.scheduleId as string, r.total]));
  let changed = 0;
  for (const s of schedules) {
    const next = scheduleStatus(s, paid.get(s.id) ?? 0, today);
    if (next !== s.status) {
      await db.update(clientPaymentSchedules).set({ status: next }).where(eq(clientPaymentSchedules.id, s.id));
      changed++;
    }
  }
  return changed;
}

/** Schedules + payments + balance for one client. Returns null when the client does not exist. */
export async function getClientFinance(clientId: string, db: Db = getDb()): Promise<ClientFinance | null> {
  if (!(await clientExists(clientId, db))) return null;
  const today = todayPk();
  const [scheduleRows, payments] = await Promise.all([
    db
      .select(scheduleColumns)
      .from(clientPaymentSchedules)
      .where(eq(clientPaymentSchedules.clientId, clientId))
      .orderBy(asc(clientPaymentSchedules.dueDate), asc(clientPaymentSchedules.createdAt), asc(clientPaymentSchedules.id))
      .limit(LIMIT),
    listPayments(clientId, db),
  ]);
  const paid = paidBySchedule(payments);
  const schedules: ScheduleItem[] = scheduleRows.map((s) => {
    const paidTowards = paid.get(s.id) ?? 0;
    return { ...s, paid: paidTowards, status: scheduleStatus(s, paidTowards, today) };
  });
  return { balance: clientBalance({ schedules, payments }), schedules, payments };
}

async function loadSchedule(id: string, db: Db): Promise<ScheduleItem | null> {
  const [row] = await db.select(scheduleColumns).from(clientPaymentSchedules).where(eq(clientPaymentSchedules.id, id)).limit(1);
  if (!row) return null;
  const [sum] = await db
    .select({ total: sql<number>`coalesce(sum(${clientPayments.amount}), 0)`.mapWith(Number) })
    .from(clientPayments)
    .where(eq(clientPayments.scheduleId, id));
  const paid = sum?.total ?? 0;
  return { ...row, paid, status: scheduleStatus(row, paid, todayPk()) };
}

export async function createSchedule(
  clientId: string,
  input: ScheduleFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<ScheduleItem | null> {
  if (!(await clientExists(clientId, db))) return null;
  const id = crypto.randomUUID();
  await db.insert(clientPaymentSchedules).values({
    id,
    clientId,
    title: input.title,
    amount: input.amount,
    dueDate: input.dueDate,
    status: "scheduled",
    notes: input.notes ?? null,
    createdAt: Date.now(),
  });
  await recomputeScheduleStatuses(db, clientId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client_schedule.create",
    entityType: "client_payment_schedule",
    entityId: id,
    diff: { clientId, title: input.title, amount: input.amount, dueDate: input.dueDate },
  });
  return loadSchedule(id, db);
}

const SCHEDULE_EDITABLE = ["title", "amount", "dueDate", "notes"] as const;

export async function updateSchedule(
  id: string,
  patch: Partial<ScheduleFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<ScheduleItem | null> {
  const current = await loadSchedule(id, db);
  if (!current) return null;
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Record<string, string | number | null> = {};
  for (const key of SCHEDULE_EDITABLE) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const next = patch[key] ?? null;
    if (next !== current[key]) {
      changes[key] = { from: current[key], to: next };
      values[key] = next;
    }
  }
  if (Object.keys(changes).length === 0) return current;
  await db.update(clientPaymentSchedules).set(values).where(eq(clientPaymentSchedules.id, id));
  await recomputeScheduleStatuses(db, current.clientId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client_schedule.update",
    entityType: "client_payment_schedule",
    entityId: id,
    diff: changes,
  });
  return loadSchedule(id, db);
}

/** 409 when payments are linked; returns false when the schedule does not exist. */
export async function deleteSchedule(id: string, actor: Actor, db: Db = getDb()): Promise<boolean> {
  const current = await loadSchedule(id, db);
  if (!current) return false;
  const [linked] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(clientPayments)
    .where(eq(clientPayments.scheduleId, id));
  if ((linked?.n ?? 0) > 0) {
    throw new HttpError(409, "has_payments", "This schedule has payments linked to it. Delete or unlink them first.");
  }
  await db.delete(clientPaymentSchedules).where(eq(clientPaymentSchedules.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "client_schedule.delete",
    entityType: "client_payment_schedule",
    entityId: id,
    diff: { clientId: current.clientId, title: current.title, amount: current.amount, dueDate: current.dueDate },
  });
  return true;
}

async function assertScheduleBelongs(scheduleId: string, clientId: string, db: Db): Promise<void> {
  const [row] = await db
    .select({ clientId: clientPaymentSchedules.clientId })
    .from(clientPaymentSchedules)
    .where(eq(clientPaymentSchedules.id, scheduleId))
    .limit(1);
  if (!row || row.clientId !== clientId) {
    throw new HttpError(400, "validation_error", "Invalid input", { scheduleId: ["Schedule does not belong to this client"] });
  }
}

async function loadPayment(id: string, db: Db): Promise<PaymentItem | null> {
  const [row] = await db
    .select(paymentColumns)
    .from(clientPayments)
    .leftJoin(clientPaymentSchedules, eq(clientPayments.scheduleId, clientPaymentSchedules.id))
    .where(eq(clientPayments.id, id))
    .limit(1);
  return row ?? null;
}

export async function createPayment(
  clientId: string,
  input: PaymentFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<PaymentItem | null> {
  if (!(await clientExists(clientId, db))) return null;
  if (input.scheduleId) await assertScheduleBelongs(input.scheduleId, clientId, db);
  const id = crypto.randomUUID();
  await db.insert(clientPayments).values({
    id,
    clientId,
    scheduleId: input.scheduleId ?? null,
    amount: input.amount,
    paidOn: input.paidOn,
    method: input.method,
    reference: input.reference ?? null,
    note: input.note ?? null,
    recordedByUserId: actor.id,
    createdAt: Date.now(),
  });
  await recomputeScheduleStatuses(db, clientId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client_payment.create",
    entityType: "client_payment",
    entityId: id,
    diff: { clientId, scheduleId: input.scheduleId ?? null, amount: input.amount, paidOn: input.paidOn, method: input.method },
  });
  return loadPayment(id, db);
}

const PAYMENT_EDITABLE = ["amount", "paidOn", "method", "scheduleId", "reference", "note"] as const;

export async function updatePayment(
  id: string,
  patch: Partial<PaymentFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<PaymentItem | null> {
  const current = await loadPayment(id, db);
  if (!current) return null;
  if (patch.scheduleId) await assertScheduleBelongs(patch.scheduleId, current.clientId, db);
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Record<string, string | number | null> = {};
  for (const key of PAYMENT_EDITABLE) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const next = patch[key] ?? null;
    if (next !== current[key]) {
      changes[key] = { from: current[key], to: next };
      values[key] = next;
    }
  }
  if (Object.keys(changes).length === 0) return current;
  await db.update(clientPayments).set(values).where(eq(clientPayments.id, id));
  await recomputeScheduleStatuses(db, current.clientId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client_payment.update",
    entityType: "client_payment",
    entityId: id,
    diff: changes,
  });
  return loadPayment(id, db);
}

export async function deletePayment(id: string, actor: Actor, db: Db = getDb()): Promise<boolean> {
  const current = await loadPayment(id, db);
  if (!current) return false;
  await db.delete(clientPayments).where(eq(clientPayments.id, id));
  await recomputeScheduleStatuses(db, current.clientId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client_payment.delete",
    entityType: "client_payment",
    entityId: id,
    diff: { clientId: current.clientId, amount: current.amount, paidOn: current.paidOn, scheduleId: current.scheduleId },
  });
  return true;
}

const receivableSelect = {
  clientId: clients.id,
  name: clients.name,
  city: clients.city,
  totalDue: receivableExpr.totalDue.mapWith(Number),
  totalPaid: receivableExpr.totalPaid.mapWith(Number),
  outstanding: sql<number>`${outstandingExpr}`.mapWith(Number),
  overdueAmount: receivableExpr.overdueAmount.mapWith(Number),
  overdueCount: receivableExpr.overdueCount.mapWith(Number),
  nextDueDate: receivableExpr.nextDueDate,
};

export async function listReceivables(
  params: {
    page: number;
    pageSize: number;
    q: string;
    filter: ReceivablesFilter;
    sort: { key: string; dir: "asc" | "desc" };
  },
  db: Db = getDb(),
): Promise<{ items: ReceivableRow[]; total: number }> {
  const where = buildReceivablesWhere({ q: params.q, filter: params.filter });
  const [items, totalRows] = await Promise.all([
    db
      .select(receivableSelect)
      .from(clients)
      .where(where)
      .orderBy(...buildReceivablesOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(clients).where(where),
  ]);
  return { items, total: totalRows[0]?.n ?? 0 };
}

/** Totals across all active clients (receivables stat cards). */
export async function getReceivablesSummary(db: Db = getDb()): Promise<ReceivablesSummary> {
  const [row] = await db
    .select({
      totalOutstanding: sql<number>`coalesce(sum(${outstandingExpr}), 0)`.mapWith(Number),
      overdueAmount: sql<number>`coalesce(sum(${receivableExpr.overdueAmount}), 0)`.mapWith(Number),
      clientsOverdue: sql<number>`coalesce(sum(case when ${receivableExpr.overdueCount} > 0 then 1 else 0 end), 0)`.mapWith(Number),
    })
    .from(clients)
    .where(eq(clients.status, "active"));
  return row ?? { totalOutstanding: 0, overdueAmount: 0, clientsOverdue: 0 };
}
