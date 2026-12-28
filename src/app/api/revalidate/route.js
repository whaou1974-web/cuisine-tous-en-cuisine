import { revalidatePath } from "next/cache";

export async function GET(request) {
  // Optional secret check (set REVALIDATE_SECRET in Vercel env if desired)
  const secret = process.env.REVALIDATE_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    const url = new URL(request.url);
    const token = url.searchParams.get("secret");
    if (auth !== `Bearer ${secret}` && token !== secret) {
      return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  revalidatePath("/");
  // Revalidate recipe pages too (wildcard via layout/path not directly supported; revalidatePath '/' with 'layout' covers)
  revalidatePath("/", "layout");

  return Response.json({
    ok: true,
    revalidated: true,
    at: new Date().toISOString(),
  });
}
