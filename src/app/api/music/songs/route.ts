import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSong } from "@/lib/music";
import { canUpload } from "@/lib/roles";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canUpload(user.role)) {
    return NextResponse.json(
      { error: "Managers and above can add songs." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const title = String(record.title ?? "");
  const notes = record.notes != null ? String(record.notes) : undefined;
  const status =
    String(record.status ?? "archive") === "active" ? "active" : "archive";

  try {
    const song = await createSong({ title, notes, status });
    revalidatePath("/app/music");
    return NextResponse.json({ ok: true, song });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Could not add song.",
      },
      { status: 400 },
    );
  }
}
