import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/portal/format";
import { clientLogoUrl } from "@/lib/portal/schemas/clients";
import { cn } from "@/lib/utils";

export function ClientAvatar({
  client,
  className,
}: {
  client: { id: string; name: string; logoKey: string | null; updatedAt: number };
  className?: string;
}) {
  return (
    <Avatar className={cn("size-8 rounded-lg", className)}>
      <AvatarImage src={clientLogoUrl(client)} alt={`${client.name} logo`} className="object-contain" />
      <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">
        {initials(client.name)}
      </AvatarFallback>
    </Avatar>
  );
}
