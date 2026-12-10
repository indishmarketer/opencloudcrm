import { notFound } from "next/navigation";
import { getFormBySlug, publicFormView } from "@/lib/forms";
import SavedForm from "@/components/SavedForm";
import type { Metadata } from "next";
import { sharePageMetadata } from "@/lib/ogImage";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  if (!form || form.isFixed) return { title: "Not found" };
  return {
    ...await sharePageMetadata(`/f/${slug}`, form.heading || form.name, form.introText || `Open the ${form.name} form.`),
    robots: { index: false },
  };
}

/** Standalone public page for a form with a saved slug.
 * Accessible at /f/<slug> -- a shareable link the owner can send directly,
 * independent of any page or popup placement. */
export default async function StandaloneFormPage({ params }: Props) {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  // The Sign up / Log in form is driven by the auth pages, not by this
  // generic submit path -- its definition API refuses it, so without this
  // guard /f/auth rendered a bare "Could not load this form" instead of a 404.
  if (!form || form.isFixed) notFound();

  // The definition is already in hand here, so hand it straight to the
  // form rather than making the browser ask for it again.
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <SavedForm formId={form.id} showHeading initialForm={publicFormView(form)} />
    </div>
  );
}
