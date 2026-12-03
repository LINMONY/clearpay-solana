import { NextResponse } from "next/server";

export const runtime = "nodejs";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      rules: [
        {
          pathPattern: "/api/actions/check",
          apiPath: "/api/actions/check",
        },
        {
          pathPattern: "/check/*",
          apiPath: "/api/actions/check?mint=*",
        },
      ],
    },
    { headers: HEADERS }
  );
}
