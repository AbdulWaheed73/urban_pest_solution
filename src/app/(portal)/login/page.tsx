import { LoginForm } from "./login-form";
import { safeNextPath } from "@/lib/portal/auth-helpers";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main
      id="main"
      className="flex flex-1 items-center justify-center bg-gradient-to-b from-forest-light to-background p-4 md:p-6"
    >
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image */}
          <img src="/icon.png" alt="Urban Pest Solution" width={56} height={56} className="size-14 rounded-xl shadow-sm" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Urban Pest Solution</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Portal for Urban Pest Solution staff and clients
            </p>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-sm md:p-6">
          <LoginForm next={safeNextPath(next) ?? ""} />
        </div>
      </div>
    </main>
  );
}
