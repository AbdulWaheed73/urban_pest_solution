import { notFound } from "next/navigation";
import { requireUser } from "@/lib/portal/auth";
import { CheckWizard } from "@/components/portal/me/check/check-wizard";
import type { DevPreview } from "@/components/portal/me/check/dev-preview";
import type { CheckStep, CheckVerdict } from "@/stores/checkin-store";

export const metadata = { title: "Check in" };

const STEPS: CheckStep[] = ["intro", "locating", "camera", "review", "submitting", "result"];
const VERDICTS: CheckVerdict[] = ["verified", "flagged", "rejected"];

function pick<T extends string>(raw: string | string[] | undefined, allowed: readonly T[]): T | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return allowed.find((a) => a === v) ?? null;
}

export default async function CheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ assignmentId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser("employee");
  const { assignmentId } = await params;
  const sp = await searchParams;
  const type = pick(sp.type, ["in", "out"] as const);
  if (!type) notFound();

  // QA only: pre-sets the wizard with fixture data. Never active in production builds.
  let dev: DevPreview | undefined;
  if (process.env.NODE_ENV !== "production") {
    const step = pick(sp.step, STEPS);
    const autoSubmit = sp.autoSubmit === "1";
    if (step || autoSubmit) {
      dev = { step: step ?? "review", verdict: pick(sp.verdict, VERDICTS) ?? "verified", autoSubmit };
    }
  }

  return <CheckWizard assignmentId={assignmentId} type={type} dev={dev} />;
}
