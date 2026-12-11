import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/portal/format";
import { cn } from "@/lib/utils";

/** Technician photo via the access-checked file route; initials when no photo is on file. */
export function EmployeeAvatar({
  employeeId,
  name,
  hasPhoto,
  className,
}: {
  employeeId: string;
  name: string;
  hasPhoto: boolean;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-10 ring-2 ring-background", className)}>
      {hasPhoto && <AvatarImage src={`/api/portal/files/employee-photo/${employeeId}`} alt={name} />}
      <AvatarFallback className="bg-forest-light text-xs font-semibold text-forest">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
