import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { getFormById } from "@/lib/forms/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (
      !session.isSuperAdmin &&
      !session.roles.includes("ADMIN") &&
      !session.roles.includes("HR_MANAGER")
    ) {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const form = await getFormById(id);
    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const number = typeof body?.number === "string" ? body.number.trim() : "";

    if (!name || !email) {
      return NextResponse.json(
        { error: "Name and Email are required." },
        { status: 400 }
      );
    }

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";
    const params = new URLSearchParams({ name, email });
    if (number) params.set("number", number);
    const shareUrl = `${origin}/payroll/forms/${form.id}?${params.toString()}`;

    const token = process.env.NOTIFY_EMAIL_TOKEN?.trim();
    const endpoint =
      process.env.NOTIFY_API_URL?.trim() ||
      "https://api-notify.mantracare.com/api/v1/notifications/trigger";

    let deliveredVia = "console";
    if (token) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            trigger: "Form Invitation",
            recipients: [email],
            payload: {
              name,
              email,
              number,
              form_title: form.title,
              form_link: shareUrl,
            },
          }),
        });
        if (res.ok) {
          deliveredVia = "email";
        }
      } catch {
        // Fallback recorded below
      }
    } else if (process.env.NODE_ENV !== "production") {
      console.log(
        `[Form Share] Invitation for "${form.title}" to ${name} <${email}>${
          number ? ` (${number})` : ""
        }: ${shareUrl}`
      );
    }

    return NextResponse.json({
      success: true,
      deliveredVia,
      shareUrl,
      recipient: { name, email, number },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to send form", details: err.message },
      { status: 500 }
    );
  }
}
