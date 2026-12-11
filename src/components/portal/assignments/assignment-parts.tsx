import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/portal/format";
import { employeePhotoUrl } from "@/lib/portal/schemas/employees";
import type { AssignmentStatus } from "@/lib/portal/assignments";
import { cn } from "@/lib/utils";

export interface PersonLike {
  id: string;
  fullName: string;
  photoKey: string | null;
  designation: string | null;
}

export function PersonAvatar({ person, className }: { person: PersonLike; className?: string }) {
  return (
    <Avatar className={cn("size-9", className)}>
      <AvatarImage
        src={employeePhotoUrl({ id: person.id, photoKey: person.photoKey, updatedAt: 0 })}
        alt={`${person.fullName} photo`}
        className="object-cover"
      />
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
        {initials(person.fullName)}
      </AvatarFallback>
    </Avatar>
  );
}

export function PersonCell({ person }: { person: PersonLike }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PersonAvatar person={person} />
      <div className="min-w-0">
        <p className="truncate font-medium">{person.fullName}</p>
        {person.designation && <p className="truncate text-xs text-muted-foreground">{person.designation}</p>}
      </div>
    </div>
  );
}

const STATUS_STYLE: Record<AssignmentStatus, { label: string; className?: string; variant: "default" | "secondary" | "outline" }> = {
  active: { label: "Active", className: "bg-forest text-white", variant: "default" },
  upcoming: { label: "Upcoming", className: "bg-amber/15 text-amber", variant: "secondary" },
  ended: { label: "Ended", variant: "secondary" },
  inactive: { label: "Disabled", variant: "outline" },
};

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <Badge variant={s.variant} className={s.className}>
      {s.label}
    </Badge>
  );
}
