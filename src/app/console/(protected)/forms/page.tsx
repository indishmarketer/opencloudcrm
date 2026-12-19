import ConsoleForms from "@/components/ConsoleForms";
import { listForms } from "@/lib/forms";

export default async function ConsoleFormsPage() {
  const forms = await listForms();
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">Forms and responses</h1>
      <div className="mt-8">
        <ConsoleForms forms={forms} />
      </div>
    </div>
  );
}
