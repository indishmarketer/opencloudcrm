import { pool } from "@/lib/db";
import {
  elementsToFields,
  formDefinitionToElements,
  normalizeFormElements,
  type FormCanvasElement,
  type FormDefinition,
  type FormDesign,
  type FormField,
  type FormSubmissionAction,
} from "@/lib/formsShape";

type FormRow = {
  id: number;
  name: string;
  slug: string | null;
  heading: string;
  intro_text: string;
  fields: FormField[];
  elements?: FormCanvasElement[];
  submit_label: string;
  success_heading: string;
  success_text: string;
  success_image?: string;
  submission_action?: FormSubmissionAction;
  redirect_url?: string;
  notify_email: string | null;
  source: string;
  system_role: "contact" | "newsletter" | null;
  verify_email: boolean;
  design: FormDesign;
  is_fixed: boolean;
  created_at: Date;
  updated_at: Date;
};

function toDefinition(row: FormRow): FormDefinition {
  const elements =
    Array.isArray(row.elements) && row.elements.length > 0
      ? normalizeFormElements(row.elements)
      : formDefinitionToElements({
          heading: row.heading,
          introText: row.intro_text,
          fields: row.fields || [],
          submitLabel: row.submit_label,
        });

  return {
    id: row.id,
    name: row.name,
    slug: row.slug || "",
    heading: row.heading,
    introText: row.intro_text,
    fields: row.fields || [],
    elements,
    submitLabel: row.submit_label,
    successHeading: row.success_heading,
    successText: row.success_text,
    successImage: row.success_image || "",
    submissionAction: row.submission_action === "redirect" ? "redirect" : "message",
    redirectUrl: row.redirect_url || "",
    notifyEmail: row.notify_email || "",
    source: row.source || "",
    systemRole: row.system_role || null,
    verifyEmail: row.verify_email,
    design: row.design || {},
    isFixed: row.is_fixed === true,
  };
}

export async function listForms(): Promise<(FormDefinition & { submissionCount: number })[]> {
  const result = await pool.query<FormRow & { submission_count: string }>(
    `SELECT f.*, COUNT(s.id)::text AS submission_count
     FROM forms f LEFT JOIN form_submissions s ON s.form_id = f.id
     GROUP BY f.id ORDER BY f.created_at DESC`,
  );
  return result.rows.map((row) => ({ ...toDefinition(row), submissionCount: Number(row.submission_count) }));
}

export async function getFormById(id: number): Promise<FormDefinition | null> {
  const result = await pool.query<FormRow>("SELECT * FROM forms WHERE id = $1", [id]);
  const row = result.rows[0];
  return row ? toDefinition(row) : null;
}

export async function getFormBySlug(slug: string): Promise<FormDefinition | null> {
  const result = await pool.query<FormRow>("SELECT * FROM forms WHERE slug = $1", [slug]);
  const row = result.rows[0];
  return row ? toDefinition(row) : null;
}

export async function createForm(input: Omit<FormDefinition, "id">): Promise<number> {
  const elements =
    input.elements && input.elements.length > 0 ? input.elements : formDefinitionToElements(input);
  const fields = elementsToFields(elements);

  const result = await pool.query<{ id: number }>(
    `INSERT INTO forms (name, slug, heading, intro_text, fields, elements, submit_label, success_heading, success_text, submission_action, redirect_url, notify_email, verify_email, design, is_fixed, source, success_image)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15, $16, $17) RETURNING id`,
    [
      input.name,
      input.slug || null,
      input.heading,
      input.introText,
      JSON.stringify(fields.length > 0 ? fields : input.fields),
      JSON.stringify(elements),
      input.submitLabel,
      input.successHeading,
      input.successText,
      input.submissionAction || "message",
      input.redirectUrl || "",
      input.notifyEmail || null,
      input.verifyEmail,
      JSON.stringify(input.design),
      input.isFixed === true,
      input.source,
      input.successImage || "",
    ],
  );
  return result.rows[0].id;
}

export async function updateForm(id: number, input: Omit<FormDefinition, "id">): Promise<boolean> {
  const existing = await getFormById(id);
  if (!existing) return false;

  const elements =
    input.elements && input.elements.length > 0 ? input.elements : formDefinitionToElements(input);

  let fields = elementsToFields(elements);
  if (existing.isFixed) {
    // The Sign up / Log in form preserves its fixed field structure; only
    // its copy and design are editable.
    fields = existing.fields;
  }

  const result = await pool.query(
    `UPDATE forms SET name = $1, slug = $2, heading = $3, intro_text = $4, fields = $5::jsonb,
       elements = $6::jsonb, submit_label = $7, success_heading = $8, success_text = $9,
       submission_action = $10, redirect_url = $11, notify_email = $12,
       verify_email = $13, design = $14::jsonb, source = $16, success_image = $17,
       system_role = $18, updated_at = now()
     WHERE id = $15`,
    [
      input.name,
      input.slug || null,
      input.heading,
      input.introText,
      JSON.stringify(fields),
      JSON.stringify(elements),
      input.submitLabel,
      input.successHeading,
      input.successText,
      input.submissionAction || "message",
      input.redirectUrl || "",
      input.notifyEmail || null,
      input.verifyEmail,
      JSON.stringify(input.design),
      id,
      input.source,
      input.successImage || "",
      input.systemRole,
    ],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteForm(id: number): Promise<boolean> {
  const form = await getFormById(id);
  // Only the Sign up / Log in form is undeletable -- core auth plumbing
  // depends on its field list existing. systemRole ('contact',
  // 'newsletter') is a label for the extra behaviour a form carries, not a
  // lock: those forms are ordinary forms the owner can delete, and the
  // behaviour goes away with them.
  if (form?.isFixed) {
    throw new Error("The Sign up / Log in form cannot be deleted -- account access depends on it.");
  }
  const result = await pool.query("DELETE FROM forms WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function recordFormSubmission(input: {
  formId: number;
  fieldValues: Record<string, string>;
  pageUrl: string;
  contactId: number | null;
}): Promise<number> {
  const result = await pool.query<{ id: number }>(
    `INSERT INTO form_submissions (form_id, field_values, page_url, contact_id)
     VALUES ($1, $2::jsonb, $3, $4) RETURNING id`,
    [input.formId, JSON.stringify(input.fieldValues), input.pageUrl, input.contactId],
  );
  return result.rows[0].id;
}

export type FormSubmissionRow = {
  id: number;
  field_values: Record<string, string>;
  page_url: string;
  created_at: Date;
  contact_id: number | null;
  contact_email: string | null;
  contact_name: string | null;
};

/** The render-safe shape SavedForm needs. Shared by GET /api/forms/[id]
 * and by server rendering, so a form drawn on the server and one fetched
 * by the browser can never disagree. notifyEmail is deliberately absent --
 * it is the one non-public field. */
export type PublicFormView = {
  id: number;
  heading: string;
  introText: string;
  fields: FormField[];
  elements: FormCanvasElement[];
  submitLabel: string;
  successHeading: string;
  successText: string;
  successImage: string;
  submissionAction: FormSubmissionAction;
  redirectUrl: string;
  verifyEmail: boolean;
  design: FormDesign;
};

export function publicFormView(form: FormDefinition): PublicFormView {
  return {
    id: form.id,
    heading: form.heading,
    introText: form.introText,
    fields: form.fields,
    elements: form.elements,
    submitLabel: form.submitLabel,
    successHeading: form.successHeading,
    successText: form.successText,
    successImage: form.successImage,
    submissionAction: form.submissionAction,
    redirectUrl: form.redirectUrl,
    verifyEmail: form.verifyEmail,
    design: form.design,
  };
}

/** Several forms at once, for a page that embeds more than one. Missing or
 * fixed ids are simply absent from the map. */
export async function getPublicFormViews(ids: number[]): Promise<Record<number, PublicFormView>> {
  const wanted = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
  if (wanted.length === 0) return {};
  const result = await pool.query<FormRow>("SELECT * FROM forms WHERE id = ANY($1::int[])", [wanted]);
  const out: Record<number, PublicFormView> = {};
  for (const row of result.rows) {
    const form = toDefinition(row);
    if (!form.isFixed) out[form.id] = publicFormView(form);
  }
  return out;
}

export async function listFormSubmissions(formId: number, limit = 200): Promise<FormSubmissionRow[]> {
  const result = await pool.query<FormSubmissionRow>(
    `SELECT s.id, s.field_values, s.page_url, s.created_at, s.contact_id,
            c.email AS contact_email, c.name AS contact_name
     FROM form_submissions s LEFT JOIN contacts c ON c.id = s.contact_id
     WHERE s.form_id = $1 ORDER BY s.created_at DESC LIMIT $2`,
    [formId, Math.min(Math.max(limit, 1), 1000)],
  );
  return result.rows;
}

export async function countFormSubmissions(formId: number): Promise<number> {
  const result = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM form_submissions WHERE form_id = $1",
    [formId],
  );
  return Number(result.rows[0]?.count || 0);
}

/** Deletes one recorded response. Any contact detail that came from it keeps
 * its value (the FK is ON DELETE SET NULL) -- removing a response should not
 * silently strip data the owner deliberately promoted onto a contact. */
export async function deleteFormSubmission(formId: number, submissionId: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM form_submissions WHERE id = $1 AND form_id = $2", [
    submissionId,
    formId,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function getFormSubmissionById(formId: number, submissionId: number): Promise<FormSubmissionRow | null> {
  const result = await pool.query<FormSubmissionRow>(
    `SELECT s.id, s.field_values, s.page_url, s.created_at, s.contact_id,
            c.email AS contact_email, c.name AS contact_name
     FROM form_submissions s LEFT JOIN contacts c ON c.id = s.contact_id
     WHERE s.id = $1 AND s.form_id = $2`,
    [submissionId, formId],
  );
  return result.rows[0] || null;
}

/** The recipient and display name for a response, independent of whether
 * its email/name fields were ever routed onto a contact record (a field's
 * "add to contact" tick can be off, but a reply still needs somewhere to
 * send to). Prefers the matched contact -- it may hold a name filled in
 * from elsewhere -- then falls back to the raw submitted answers. */
export function submissionReplyTarget(
  form: FormDefinition,
  submission: FormSubmissionRow,
): { name: string; email: string } {
  const emailField = form.fields.find((f) => f.type === "email");
  const fullNameField = form.fields.find((f) => f.type === "full_name");
  const firstNameField = form.fields.find((f) => f.type === "first_name");
  const lastNameField = form.fields.find((f) => f.type === "last_name");

  const email = submission.contact_email || (emailField ? submission.field_values[emailField.key] : "") || "";

  let name = submission.contact_name || (fullNameField ? submission.field_values[fullNameField.key] : "") || "";
  if (!name && (firstNameField || lastNameField)) {
    name = [firstNameField && submission.field_values[firstNameField.key], lastNameField && submission.field_values[lastNameField.key]]
      .filter(Boolean)
      .join(" ");
  }
  return { name, email: email.trim() };
}

export type FormSubmissionReply = {
  id: number;
  submission_id: number;
  admin_email: string;
  from_email: string;
  message: string;
  sent_at: Date;
};

export async function listFormSubmissionReplies(submissionId: number): Promise<FormSubmissionReply[]> {
  const result = await pool.query<FormSubmissionReply>(
    "SELECT id, submission_id, admin_email, from_email, message, sent_at FROM form_submission_replies WHERE submission_id = $1 ORDER BY sent_at ASC",
    [submissionId],
  );
  return result.rows;
}

export async function insertFormSubmissionReply(input: {
  submissionId: number;
  adminEmail: string;
  fromEmail: string;
  message: string;
}): Promise<FormSubmissionReply> {
  const result = await pool.query<FormSubmissionReply>(
    `INSERT INTO form_submission_replies (submission_id, admin_email, from_email, message)
     VALUES ($1, $2, $3, $4) RETURNING id, submission_id, admin_email, from_email, message, sent_at`,
    [input.submissionId, input.adminEmail, input.fromEmail, input.message],
  );
  return result.rows[0];
}
