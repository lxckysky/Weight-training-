import { NextResponse } from "next/server";
import {
  createChannelSessionToken,
  getSupabaseAdmin,
  hashPin,
  hashRoomKey,
  normalizeRoomKey,
  ROOM_TABLE,
  verifyChannelSessionToken,
  verifyPin,
} from "@/lib/supabaseServer";

interface PushBody {
  roomKey?: string;
  roomId?: string;
  pin?: string;
  sessionToken?: string;
  newPin?: string;
  clearPin?: boolean;
  createOnly?: boolean;
  payload?: unknown;
  expectedUpdatedAt?: string | null;
  forceOverwrite?: boolean;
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

    const body = (await request.json()) as PushBody;
    const rawKey = typeof body.roomKey === "string" ? body.roomKey.trim() : "";
    const rawId = typeof body.roomId === "string" ? body.roomId.trim() : "";
    const normalized = normalizeRoomKey(rawKey);

    if (!rawId && normalized.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_KEY",
          message: "ชื่อช่องต้องมีอย่างน้อย 2 ตัวอักษร",
        },
        { status: 400 }
      );
    }

    if (
      !body.payload ||
      typeof body.payload !== "object" ||
      !Array.isArray((body.payload as { days?: unknown }).days)
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_PAYLOAD",
          message: "ข้อมูลตารางไม่ถูกต้อง",
        },
        { status: 400 }
      );
    }

    const serializedSize = JSON.stringify(body.payload).length;
    if (serializedSize > 1_500_000) {
      return NextResponse.json(
        {
          ok: false,
          code: "PAYLOAD_TOO_LARGE",
          message: "ขนาดข้อมูลใหญ่เกินกำหนด (1.5 MB)",
        },
        { status: 413 }
      );
    }

    const roomHash = rawId || hashRoomKey(normalized);
    const { data: existing, error: fetchError } = await supabase
      .from(ROOM_TABLE)
      .select("room_hash, display_name, pin_hash, updated_at")
      .eq("room_hash", roomHash)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        {
          ok: false,
          code: "DB_ERROR",
          message: "เชื่อมต่อ Supabase ไม่สำเร็จ กรุณาลองใหม่",
        },
        { status: 500 }
      );
    }

    if (existing && body.createOnly) {
      return NextResponse.json(
        {
          ok: false,
          code: "CHANNEL_EXISTS",
          message:
            "ชื่อช่องนี้มีคนสร้างไว้แล้ว กรุณาตั้งชื่ออื่น หรือกดเลือกช่องนี้จากรายการแล้วกรอก PIN",
        },
        { status: 409 }
      );
    }

    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const token =
      typeof body.sessionToken === "string" ? body.sessionToken.trim() : "";

    if (existing) {
      if (existing.pin_hash) {
        const tokenValid =
          token.length > 0 &&
          verifyChannelSessionToken(token, roomHash, existing.pin_hash);

        if (!tokenValid) {
          if (!pin) {
            return NextResponse.json(
              {
                ok: false,
                code: "PIN_REQUIRED",
                message: "ช่องนี้ล็อก PIN ไว้ กรุณากรอก PIN เพื่อบันทึกทับ",
              },
              { status: 401 }
            );
          }
          if (!verifyPin(pin, roomHash, existing.pin_hash)) {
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

      if (!body.forceOverwrite) {
        const cloudMs = new Date(existing.updated_at).getTime();
        const expectedMs = body.expectedUpdatedAt
          ? new Date(body.expectedUpdatedAt).getTime()
          : 0;
        if (cloudMs > expectedMs + 1000) {
          return NextResponse.json(
            {
              ok: false,
              code: "CONFLICT",
              cloudUpdatedAt: existing.updated_at,
              message:
                "บนคลาวด์มีข้อมูลที่ใหม่กว่าเครื่องนี้ แนะนำให้ดึงข้อมูล (Load) ก่อน หรือกดยืนยันเซฟทับ",
            },
            { status: 409 }
          );
        }
      }
    }

    let nextPinHash: string | null = existing?.pin_hash ?? null;
    if (body.clearPin) {
      nextPinHash = null;
    } else if (typeof body.newPin === "string" && body.newPin.trim().length > 0) {
      nextPinHash = hashPin(body.newPin.trim(), roomHash);
    } else if (!existing && pin.length > 0) {
      nextPinHash = hashPin(pin, roomHash);
    }

    const displayName = rawKey || existing?.display_name || "My Channel";
    const nowIso = new Date().toISOString();
    const { error: upsertError } = await supabase.from(ROOM_TABLE).upsert(
      {
        room_hash: roomHash,
        display_name: displayName,
        pin_hash: nextPinHash,
        payload_json: body.payload,
        updated_at: nowIso,
      },
      { onConflict: "room_hash" }
    );

    if (upsertError) {
      return NextResponse.json(
        {
          ok: false,
          code: "DB_ERROR",
          message: "บันทึกข้อมูลขึ้น Supabase ไม่สำเร็จ",
        },
        { status: 500 }
      );
    }

    const nextSessionToken = createChannelSessionToken(roomHash, nextPinHash);

    return NextResponse.json({
      ok: true,
      roomId: roomHash,
      roomName: displayName,
      updatedAt: nowIso,
      hasPin: Boolean(nextPinHash),
      sessionToken: nextSessionToken,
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
