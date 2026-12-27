import { PublicShell } from "@/components/public-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { requireAnonymousPage } from "@/lib/require-anonymous";
import { turnstileSiteKey } from "@/lib/turnstile";

export default async function ForgotPasswordPage() {
  await requireAnonymousPage("/forgot-password");

  return (
    <PublicShell solidHeader>
      <div className="auth-panel">
        <ForgotPasswordForm turnstileSiteKey={turnstileSiteKey()} />
      </div>
    </PublicShell>
  );
}
