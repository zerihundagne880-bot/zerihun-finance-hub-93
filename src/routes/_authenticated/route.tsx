import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { RouteError } from "@/components/route-states";
import { supabase } from "@/integrations/supabase/client";
import { toDateString } from "@/lib/finance";

// Every page in this folder needs a signed-in person. The session lives in the browser, so
// the check runs there and not on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return {
      user: { id: data.user.id, email: data.user.email ?? "" },
      today: toDateString(new Date()),
    };
  },
  component: AuthenticatedLayout,
  errorComponent: RouteError,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  return (
    <AppShell email={user.email}>
      <Outlet />
    </AppShell>
  );
}
