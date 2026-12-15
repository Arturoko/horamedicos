import QRCode from "qrcode";
import { siteUrl } from "@/lib/supabase/env";

const SLUG_RE = /^[a-z0-9-]{1,80}$/;

/** Código QR que lleva al directorio de médicos de la clínica. ?formato=svg|png, ?descargar=1 */
export async function GET(
  req: Request,
  ctx: RouteContext<"/clinicas/[slug]/qr">,
) {
  const { slug } = await ctx.params;
  if (!SLUG_RE.test(slug))
    return new Response("Clínica no válida.", { status: 404 });

  const params = new URL(req.url).searchParams;
  const png = params.get("formato") === "png";
  const download = params.get("descargar") === "1";
  const target = `${siteUrl()}/clinicas/${slug}`;
  const opts = {
    errorCorrectionLevel: "M" as const,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  };
  const headers: Record<string, string> = {
    "Cache-Control": "public, max-age=86400",
  };
  if (download)
    headers["Content-Disposition"] =
      `attachment; filename="qr-${slug}.${png ? "png" : "svg"}"`;

  if (png) {
    const buf = await QRCode.toBuffer(target, {
      ...opts,
      type: "png",
      width: 1200,
    });
    return new Response(new Uint8Array(buf), {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  }
  const svg = await QRCode.toString(target, { ...opts, type: "svg" });
  return new Response(svg, {
    headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
