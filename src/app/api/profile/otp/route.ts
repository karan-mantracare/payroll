import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { getSessionContext } from "@/lib/auth/session";
import { ensureUserOtpColumns, isOtpAlwaysOn } from "@/lib/auth/direct";

const ALLOWED_METHODS = new Set(["email", "phone", "totp"]);

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureUserOtpColumns();
    const rows = await db
      .select({
        otpEnables: users.otpEnables,
        otpMethod: users.otpMethod,
        email: users.email,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    const userRow = rows[0];
    return NextResponse.json({
      otpEnables: Number(userRow?.otpEnables ?? 0) === 1 ? 1 : 0,
      otpMethod: userRow?.otpMethod || "email",
      otpAlwaysOn: isOtpAlwaysOn(),
      email: userRow?.email || session.email,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load OTP settings", details: err.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureUserOtpColumns();
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const otpEnables = body.otpEnables === true || Number(body.otpEnables) === 1 ? 1 : 0;
    const rawMethod =
      typeof body.otpMethod === "string" ? body.otpMethod.trim().toLowerCase() : "email";
    const otpMethod = ALLOWED_METHODS.has(rawMethod) ? rawMethod : "email";

    await db
      .update(users)
      .set({
        otpEnables,
        otpMethod,
        updatedAt: Date.now(),
      })
      .where(eq(users.id, session.userId));

    return NextResponse.json({
      success: true,
      otpEnables,
      otpMethod,
      otpAlwaysOn: isOtpAlwaysOn(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to update OTP settings", details: err.message },
      { status: 500 }
    );
  }
}
