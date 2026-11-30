import { NextResponse } from "next/server";
import {
  createChannelSessionToken,
  getSupabaseAdmin,
  hashRoomKey,
  normalizeRoomKey,
  ROOM_TABLE,
  verifyChannelSessionToken,
  verifyPin,
} from "@/lib/supabaseServer";

interface PullBody {
  roomKey?: string;
  roomId?: string;
  pin?: string;
  sessionToken?: string;
  knownUpdatedAt?: string | null;
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          code: "NOT_CONFIGURED",
          message:
            "ยังไม่ได้ตั้งค่า Supabase บนเซิร์ฟเวอร์ (ใช้งานแบบ Local-First ได้ปกติ)",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as PullBody;
    const rawId = typeof body.roomId === "string" ? body.roomId.trim() : "";
    const rawKey = typeof body.roomKey === "string" ? body.roomKey : "";
    const normalized = normalizeRoomKey(rawKey);

    if (!rawId && normalized.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_KEY",
          message: "กรุณาระบุชื่อช่อง (อย่างน้อย 2 ตัวอักษร)",
        },
        { status: 400 }
      );
    }

    const roomHash = rawId || hashRoomKey(normalized);
    const { data, error } = await supabase
      .from(ROOM_TABLE)
      .select("room_hash, display_name, pin_hash, payload_json, updated_at")
      .eq("room_hash", roomHash)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          code: "DB_ERROR",
          message: "เชื่อมต่อ Supabase ไม่สำเร็จ กรุณาลองใหม่",
        },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          ok: false,
          code: "NOT_FOUND",
          message: "ไม่พบช่องนี้บนคลาวด์",
        },
        { status: 404 }
      );
    }

    if (data.pin_hash) {
      const token =
        typeof body.sessionToken === "string" ? body.sessionToken.trim() : "";
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";
      const tokenValid =
        token.length > 0 &&
        verifyChannelSessionToken(token, roomHash, data.pin_hash);

      if (!tokenValid) {
        if (!pin) {
          return NextResponse.json(
            {
              ok: false,
              code: "PIN_REQUIRED",
              message: "ช่องนี้ล็อก PIN ไว้ กรุณากรอกรหัส PIN",
            },
            { status: 401 }
          );
        }
        if (!verifyPin(pin, roomHash, data.pin_hash)) {
          return NextResponse.json(
            {
              ok: false,
              code: "INVALID_PIN",
              message: "รหัส PIN ไม่ถูกต้อง",
            },
            { status: 401 }
          );
        }
      }
    }

    const sessionToken = createChannelSessionToken(
      roomHash,
      data.pin_hash ?? null
    );

    if (body.knownUpdatedAt) {
      const cloudMs = new Date(data.updated_at).getTime();
      const knownMs = new Date(body.knownUpdatedAt).getTime();
      if (Number.isFinite(knownMs) && cloudMs <= knownMs + 500) {
        return NextResponse.json({
          ok: true,
          upToDate: true,
          roomId: data.room_hash,
          roomName: data.display_name || rawKey.trim(),
          updatedAt: data.updated_at,
          hasPin: Boolean(data.pin_hash),
          sessionToken,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      upToDate: false,
      roomId: data.room_hash,
      roomName: data.display_name || rawKey.trim(),
      payload: data.payload_json,
      updatedAt: data.updated_at,
      hasPin: Boolean(data.pin_hash),
      sessionToken,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "BAD_REQUEST",
        message: "คำขอไม่ถูกต้อง",
      },
      { status: 400 }
    );
  }
}
