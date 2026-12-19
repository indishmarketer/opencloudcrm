import { notFound } from "next/navigation";
import ConsoleFormEditor from "@/components/ConsoleFormEditor";
import { getFormById } from "@/lib/forms";

export default async function ConsoleFormEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formId = Number(id);
  if (!Number.isInteger(formId)) notFound();
  const form = await getFormById(formId);
  if (!form) notFound();
  return <ConsoleFormEditor initialForm={form} backHref="/console/forms" backLabel="Forms" />;
}
