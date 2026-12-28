import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PublicRsvpLive } from "@/components/calendar/public-rsvp-live";
import { RsvpShareUnlockForm } from "@/components/calendar/rsvp-share-unlock-form";
import { PublicShell } from "@/components/public-shell";
import {
  resolvePublicShare,
  RSVP_SHARE_AUTH_COOKIE,
} from "@/lib/rsvp-share";

export const metadata = {
  title: "RSVP · Christian Choristers",
  robots: { index: false, follow: false },
};

export default async function PublicRsvpSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const jar = await cookies();
  const authCookie = jar.get(RSVP_SHARE_AUTH_COOKIE)?.value;

  const resolved = await resolvePublicShare({
    rawToken: token,
    authCookie,
  });

  if (resolved.status === "missing") {
    notFound();
  }

  return (
    <PublicShell solidHeader>
      {resolved.status === "locked" ? (
        <RsvpShareUnlockForm token={token} program={resolved.program} />
      ) : (
        <PublicRsvpLive
          token={token}
          initial={{
            program: resolved.payload.program,
            rows: resolved.payload.rows,
            updatedAt: resolved.payload.updatedAt,
          }}
        />
      )}
    </PublicShell>
  );
}
