import { getAuth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export async function GET(request: Request) {
    const { GET: handler } = toNextJsHandler(await getAuth());
    return handler(request);
}

export async function POST(request: Request) {
    const { POST: handler } = toNextJsHandler(await getAuth());
    return handler(request);
}