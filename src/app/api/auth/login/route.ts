import { NextRequest, NextResponse } from "next/server";
import { initiateLoginChallenge } from "@/lib/auth/direct";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { generateCorrelationId, logSecureError, sanitizeUserFacingError } from "@/lib/security/safe-logger";

export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId("api_login");

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_REQUEST",
          error: "Please enter your work email and password.",
          correlationId,
        },
        { status: 400 }
      );
    }

    const { email, password } = body;

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json(
        {
          success: false,
          code: "MISSING_CREDENTIALS",
          error: "Please enter both your work email and password.",
          correlationId,
        },
        { status: 400 }
      );
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const result = await initiateLoginChallenge(email, password, ipAddress, userAgent);

    if (!result.success) {
      const status =
        result.code === "ACCOUNT_LOCKED"
          ? 423 // Locked
          : result.code === "EMPLOYEE_INACTIVE" || result.code === "ACCOUNT_INACTIVE"
          ? 403 // Forbidden
          : result.code === "PORTAL_ACCESS_DENIED"
          ? 403
          : 401; // Unauthorized

      return NextResponse.json(
        {
          success: false,
          code: result.code || "AUTH_FAILED",
          error: sanitizeUserFacingError(result.error),
          correlationId: result.correlationId || correlationId,
        },
        { status }
      );
    }

    if (result.otpRequired === false && result.sessionId) {
      const response = NextResponse.json({
        success: true,
        otpRequired: false,
        redirectUrl: result.redirectUrl,
        user: result.user,
        correlationId: result.correlationId || correlationId,
      });

      const isProduction = process.env.NODE_ENV === "production";
      const maxAge = parseInt(process.env.SESSION_EXPIRY_SECONDS || "28800", 10);

      response.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: result.sessionId,
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/payroll",
        maxAge,
      });

      return response;
    }

    return NextResponse.json({
      success: true,
      otpRequired: true,
      challengeToken: result.challengeToken,
      emailMasked: result.emailMasked,
      expiresAt: result.expiresAt,
      isDevStaticEnabled: result.isDevStaticEnabled,
      correlationId: result.correlationId || correlationId,
    });
  } catch (err: any) {
    logSecureError("AuthAPI.login", err, {}, correlationId);
    return NextResponse.json(
      {
        success: false,
        code: "INTERNAL_AUTH_ERROR",
        error: "Unable to complete sign-in right now. Please try again.",
        correlationId,
      },
      { status: 500 }
    );
  }
}
