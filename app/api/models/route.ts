import { NextResponse } from "next/server";
import { modelChoices } from "@/lib/models";

export const runtime = "nodejs";

export function GET() {
  const models = modelChoices().map((choice) => ({ id: choice.id, label: choice.label }));
  return NextResponse.json({ models, defaultId: "cursor" });
}