import { notFound } from "next/navigation";
import ConsoleFormSubmissions from "@/components/ConsoleFormSubmissions";
import { getFormById, listFormSubmissions, countFormSubmissions } from "@/lib/forms";

export default async function ConsoleFormSubmissionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formId = Number(id);
  if (!Number.isInteger(formId)) notFound();
  const form = await getFormById(formId);
  if (!form) notFound();
  const [submissions, totalCount] = await Promise.all([
    listFormSubmissions(formId),
    countFormSubmissions(formId),
  ]);
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">{form.name} responses</h1>
      <div className="mt-8">
        <ConsoleFormSubmissions
          formId={form.id}
          formName={form.name}
          fields={form.fields}
          submissions={submissions.map((row) => ({
            ...row,
            created_at: new Date(row.created_at).toISOString(),
          }))}
          totalCount={totalCount}
        />
      </div>
    </div>
  );
}
