import { apiUnavailable } from "@/lib/api/unavailable";

export const dynamic = "force-dynamic";

export async function GET() { return apiUnavailable(); }
export async function POST() { return apiUnavailable(); }
export async function PUT() { return apiUnavailable(); }
export async function PATCH() { return apiUnavailable(); }
export async function DELETE() { return apiUnavailable(); }
