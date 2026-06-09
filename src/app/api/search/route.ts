import { NextRequest, NextResponse } from "next/server";
import { searchDocuments } from "@/lib/search";
import type { SearchMode } from "@/lib/search/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      query?: string;
      limit?: number;
      fileName?: string;
      mode?: SearchMode;
    };

    const query = body.query?.trim();
    if (!query) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const response = await searchDocuments({
      query,
      limit: body.limit,
      fileName: body.fileName,
      mode: body.mode,
    });

    return NextResponse.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
