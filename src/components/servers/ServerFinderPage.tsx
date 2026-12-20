import { defaultFilters, emptyResponse, type FinderFilters } from "@/lib/servers/finder";
import { findPublicServers } from "@/lib/servers/publicCatalog";
import ServerFinder from "@/components/servers/ServerFinder";
import { getServerContent, getServerProviderLogos } from "@/lib/servers/content";

export default async function ServerFinderPage({ category = "all", guided = false }: { category?: FinderFilters["category"]; guided?: boolean }) {
  let initialData = emptyResponse();
  let initialError = "";
  try {
    initialData = await findPublicServers(defaultFilters(category));
  } catch {
    initialError = "The catalog is temporarily unavailable. Please try again later.";
  }
  const [page, logos] = await Promise.all([getServerContent(), getServerProviderLogos()]);
  return <ServerFinder initialData={initialData} initialCategory={category} guided={guided} initialError={initialError} content={page.content} logos={logos} />;
}
