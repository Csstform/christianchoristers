import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function RsvpShareNotFound() {
  return (
    <PublicShell solidHeader>
      <div className="auth-panel">
        <h1>Link not available</h1>
        <p className="muted">
          This RSVP share link is invalid or has been revoked.
        </p>
        <p>
          <Link href="/">Back to home</Link>
        </p>
      </div>
    </PublicShell>
  );
}
