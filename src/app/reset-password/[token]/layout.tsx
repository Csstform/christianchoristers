import { requireAnonymousPage } from "@/lib/require-anonymous";

export default async function ResetPasswordTokenLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await requireAnonymousPage(`/reset-password/${token}`);
  return children;
}
