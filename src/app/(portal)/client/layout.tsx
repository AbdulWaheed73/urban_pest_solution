import { requireUser } from "@/lib/portal/auth";
import { getClient } from "@/lib/portal/data/clients";
import { ClientNav } from "@/components/shell/client-nav";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("client");
  const client = user.clientId ? await getClient(user.clientId) : null;
  return (
    <div className="flex min-h-svh flex-col bg-muted/30">
      <ClientNav
        email={user.email}
        client={client ? { id: client.id, name: client.name, hasLogo: !!client.logoKey } : null}
      />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6 lg:p-8">
        {children}
      </main>
      <footer className="border-t bg-background py-4 text-center text-xs text-muted-foreground">
        Urban Pest Solution &middot; Client portal
      </footer>
    </div>
  );
}
