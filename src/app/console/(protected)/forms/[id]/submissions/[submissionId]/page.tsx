import { notFound } from "next/navigation";
import ConsoleFormSubmissionThread from "@/components/ConsoleFormSubmissionThread";
import { getFormById, getFormSubmissionById, listFormSubmissionReplies, submissionReplyTarget } from "@/lib/forms";

export default async function ConsoleFormSubmissionPage({
  params,
}: {
  params: Promise<{ id: string; submissionId: string }>;
}) {
  const { id, submissionId } = await params;
  const formId = Number(id);
  const subId = Number(submissionId);
  if (!Number.isInteger(formId) || !Number.isInteger(subId)) notFound();

  const form = await getFormById(formId);
  if (!form) notFound();
  const submission = await getFormSubmissionById(formId, subId);
  if (!submission) notFound();
  const replies = await listFormSubmissionReplies(subId);
  const target = submissionReplyTarget(form, submission);

  return (
    <ConsoleFormSubmissionThread
      formId={form.id}
      formName={form.name}
      fields={form.fields}
      target={target}
      submission={{ ...submission, created_at: submission.created_at.toISOString() }}
      replies={replies.map((r) => ({ ...r, sent_at: r.sent_at.toISOString() }))}
    />
  );
}
