import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanDbErrorMessage } from "@/lib/apiHandler";

/**
 * Diagnostics for the configured SQLite database. Reports only its storage
 * mode, never the connection string or local file path.
 */
export async function GET() {
  const raw = process.env.DATABASE_URL;

  const env = {
    DATABASE_URL_set: Boolean(raw),
    storage: raw ? (raw.startsWith("file:") ? "sqlite-file" : "remote-sqlite") : null,
  };

  if (!raw) {
    return NextResponse.json(
      {
        ok: false,
        env,
        problem: "DATABASE_URL is not set. Copy .env.example to .env for local development.",
      },
      { status: 500 }
    );
  }

  try {
    const patients = await prisma.patient.count();
    const physicians = await prisma.physician.count();
    const exercises = await prisma.exercise.count();
    const attempts = await prisma.attempt.count();
    return NextResponse.json({
      ok: true,
      env,
      tables: { physicians, patients, exercises, attempts },
    });
  } catch (err) {
    console.error("Health check failed:", err);
    const message = cleanDbErrorMessage(err);
    const missingTables = /does not exist|relation .* does not exist|no such table|P2021/i.test(message);
    return NextResponse.json(
      {
        ok: false,
        env,
        problem: missingTables
          ? "Connected, but the tables are missing — run `npx prisma db push` against this database."
          : "Could not query the database.",
        detail: message,
      },
      { status: 500 }
    );
  }
}
