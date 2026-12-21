import { adminApiUnavailable } from "@/lib/api/admin-unavailable";

export const dynamic = "force-dynamic";

export async function GET() { return adminApiUnavailable(); }
export async function POST() { return adminApiUnavailable(); }
export async function PUT() { return adminApiUnavailable(); }
export async function PATCH() { return adminApiUnavailable(); }
export async function DELETE() { return adminApiUnavailable(); }
