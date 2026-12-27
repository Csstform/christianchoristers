import { redirect } from "next/navigation";
import {
  APP_THEME_BOOT_SCRIPT,
  AppThemeProvider,
} from "@/components/app-theme";
import { getCurrentUser } from "@/lib/auth";

export default async function MemberAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    // Clear any stale/forged cookie so middleware cannot bounce us back to /app.
    redirect("/auth/clear-session?next=/login");
  }

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: APP_THEME_BOOT_SCRIPT }} />
      <AppThemeProvider>
        <div className="app-shell">{children}</div>
      </AppThemeProvider>
    </>
  );
}
