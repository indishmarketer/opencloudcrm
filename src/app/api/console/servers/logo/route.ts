import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { fetchServerLogo, serverLogoRequestSchema, uploadServerLogo } from "@/lib/servers/logos";
import { CatalogError } from "@/lib/servers/catalog";

export async function POST(req: Request) {
  return serverAdminRequest(req, async () => {
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new CatalogError("Choose an image file.");
      const name = String(form.get("name") || "Provider").slice(0, 200);
      return uploadServerLogo(file, name);
    }
    return fetchServerLogo(serverLogoRequestSchema.parse(await readServerBody(req)));
  });
}
