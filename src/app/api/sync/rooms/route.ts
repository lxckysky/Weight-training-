import { NextResponse } from "next/server";
import { getSupabaseAdmin, ROOM_TABLE } from "@/lib/supabaseServer";

export async function GET(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({
      ok: false,
      configured: false,
      rooms: [],
    });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().toLowerCase();

  try {
    const { data, error } = await supabase
      .from(ROOM_TABLE)
      .select("room_hash, display_name, pin_hash, updated_at")
      .order("updated_at", { ascending: false })
      .limit(60);

    if (error) {
      return NextResponse.json(
        { ok: false, configured: true, rooms: [], message: "โหลดรายชื่อช่องไม่สำเร็จ" },
        { status: 500 }
      );
    }

    const rooms = (data || [])
      .filter((row) => typeof row.display_name === "string" && row.display_name.trim().length > 0)
      .filter((row) =>
        query ? row.display_name.toLowerCase().includes(query) : true
      )
      .map((row) => ({
        id: row.room_hash as string,
        name: row.display_name as string,
        hasPin: Boolean(row.pin_hash),
        updatedAt: row.updated_at as string,
      }));

    return NextResponse.json({
      ok: true,
      configured: true,
      rooms,
    });
  } catch {
    return NextResponse.json(
      { ok: false, configured: true, rooms: [] },
      { status: 500 }
    );
  }
}
