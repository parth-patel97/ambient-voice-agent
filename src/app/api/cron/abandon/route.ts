import { NextRequest } from "next/server";
import { sweepAbandoned } from "@/lib/abandon";

// Daily backstop (Hobby plan cap). Primary sweep runs inline on each session start.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const swept = await sweepAbandoned();
  return Response.json({ swept });
}
