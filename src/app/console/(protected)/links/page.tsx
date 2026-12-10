import ConsoleLinks from "@/components/ConsoleLinks";
import { SITE_URL } from "@/lib/liveSiteUrl";

export default function ConsoleLinksPage() {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">Link shortener</h1>
      <p className="mt-3 max-w-2xl text-sm text-ink-soft">
        Short, clean links on your own domain that redirect to any destination, affiliate links
        included. The referral URL is kept intact, so tracking is never lost, and every click is
        counted by country and source. Add a link below, or create one from an AI agent over MCP.
      </p>
      <div className="mt-8">
        <ConsoleLinks siteUrl={SITE_URL} />
      </div>
    </div>
  );
}
