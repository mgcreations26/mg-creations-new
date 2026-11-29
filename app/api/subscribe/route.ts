import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SUBSCRIBERS_CSV_PATH = path.join(process.cwd(), "data", "subscribers.csv");
const CSV_HEADER =
  "SubscriberID,SignupDate,FirstName,LastName,Email,Source,Status,PromoIssued,Converted,CRM_ClientID,Notes";

function sanitizeCsvField(value: string): string {
  const trimmed = value.replace(/[\r\n]+/g, " ").trim();
  const safe = /^[=+\-@\t]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function extractEmailFromCsvLine(line: string): string {
  const cols: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cols.push(current);
  return (cols[4] ?? "").trim().toLowerCase();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      email?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      source?: unknown;
    } | null;

    if (!body || typeof body.email !== "string") {
      return NextResponse.json(
        { error: "Please enter your email address." },
        { status: 400 }
      );
    }

    const email = body.email.trim();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const firstName =
      typeof body.firstName === "string" ? body.firstName.trim().slice(0, 80) : "";
    const lastName =
      typeof body.lastName === "string" ? body.lastName.trim().slice(0, 80) : "";
    const source =
      typeof body.source === "string" && body.source.trim()
        ? body.source.trim().slice(0, 80)
        : "Website";

    let existingContent = "";
    let canWriteCsv = true;
    try {
      existingContent = await fs.readFile(SUBSCRIBERS_CSV_PATH, "utf8");
    } catch {
      try {
        await fs.mkdir(path.dirname(SUBSCRIBERS_CSV_PATH), { recursive: true });
        await fs.writeFile(SUBSCRIBERS_CSV_PATH, `${CSV_HEADER}\n`, "utf8");
        existingContent = `${CSV_HEADER}\n`;
      } catch (fsError) {
        canWriteCsv = false;
        console.warn("[Subscribe API] Local CSV unavailable (read-only FS):", fsError);
      }
    }

    const lines = existingContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const normalizedEmail = email.toLowerCase();
    const alreadySubscribed = lines
      .slice(1)
      .some((line) => extractEmailFromCsvLine(line) === normalizedEmail);

    if (!alreadySubscribed) {
      const subscriberId = `SUB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const signupDate = new Date().toISOString();

      if (canWriteCsv) {
        try {
          const row = [
            sanitizeCsvField(subscriberId),
            sanitizeCsvField(signupDate),
            sanitizeCsvField(firstName),
            sanitizeCsvField(lastName),
            sanitizeCsvField(email),
            sanitizeCsvField(source),
            "Active",
            "WELCOME10",
            "No",
            "",
            "",
          ].join(",");

          const prefix =
            existingContent.length > 0 && !existingContent.endsWith("\n") ? "\n" : "";
          await fs.appendFile(SUBSCRIBERS_CSV_PATH, `${prefix}${row}\n`, "utf8");
        } catch (appendError) {
          console.warn("[Subscribe API] Failed to append local CSV:", appendError);
        }
      }

      const appsScriptUrl = process.env.NEXT_PUBLIC_APPS_SCRIPT_URL?.trim();
      if (appsScriptUrl) {
        try {
          const appsScriptRes = await fetch(appsScriptUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subscriberId,
              signupDate,
              firstName,
              lastName,
              email,
              source: "Website Storefront",
              promoIssued: "WELCOME10",
            }),
            redirect: "follow",
          });

          if (!appsScriptRes.ok) {
            console.warn(
              `[Subscribe API] Apps Script returned HTTP ${appsScriptRes.status}`
            );
          }
        } catch (appsScriptError) {
          console.warn(
            "[Subscribe API] Failed to forward signup to Apps Script:",
            appsScriptError
          );
        }
      }
    }

    return NextResponse.json({
      ok: true,
      couponCode: "WELCOME10",
      discountPercent: 10,
      alreadySubscribed,
      message: alreadySubscribed
        ? "You're already subscribed! Here is your 10% off code:"
        : "Welcome to MG Creations! Use your 10% off code at checkout:",
    });
  } catch (error) {
    console.error("[Subscribe API] Failed to record subscriber:", error);
    return NextResponse.json(
      { error: "Unable to subscribe right now. Please try again." },
      { status: 500 }
    );
  }
}
