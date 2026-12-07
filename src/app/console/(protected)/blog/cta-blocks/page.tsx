import ConsoleBlogCtaBlocks from "@/components/ConsoleBlogCtaBlocks";
import { listCtaBlocks } from "@/lib/blogCtaBlocks";

export const dynamic = "force-dynamic";

export default async function BlogCtaBlocksPage() {
  return <ConsoleBlogCtaBlocks initial={await listCtaBlocks()} />;
}
