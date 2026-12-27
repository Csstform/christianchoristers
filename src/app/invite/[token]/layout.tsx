import { requireAnonymousPage } from "@/lib/require-anonymous";

export default async function InviteTokenLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await requireAnonymousPage(`/invite/${token}`);
  return children;
}
