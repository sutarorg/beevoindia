import { apiUnavailable } from "@/lib/api/unavailable";

export async function GET() {
  return apiUnavailable();
}
