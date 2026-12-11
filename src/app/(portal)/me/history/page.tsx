import { requireUser } from "@/lib/portal/auth";
import { HistoryView } from "@/components/portal/me/history-view";

export const metadata = { title: "History" };

export default async function MeHistory() {
  await requireUser("employee");
  return <HistoryView />;
}
