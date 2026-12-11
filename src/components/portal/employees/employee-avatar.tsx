import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/portal/format";
import { employeePhotoUrl } from "@/lib/portal/schemas/employees";
import { cn } from "@/lib/utils";

export function EmployeeAvatar({
  employee,
  className,
}: {
  employee: { id: string; fullName: string; photoKey: string | null; updatedAt: number };
  className?: string;
}) {
  return (
    <Avatar className={cn("size-9", className)}>
      <AvatarImage src={employeePhotoUrl(employee)} alt={`${employee.fullName} photo`} className="object-cover" />
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
        {initials(employee.fullName)}
      </AvatarFallback>
    </Avatar>
  );
}
