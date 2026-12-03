import { NextResponse } from "next/server";
import { UnauthorizedError } from "./auth";

export function handleApiError(err: unknown, fallback = "Internal server error") {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : fallback },
    { status: 500 }
  );
}
