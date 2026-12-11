import { notFound } from "next/navigation";
import { KitchenSink } from "@/components/portal/_dev/kitchen-sink";

export const metadata = { title: "Kitchen sink" };

export default function KitchenSinkPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <KitchenSink />;
}
