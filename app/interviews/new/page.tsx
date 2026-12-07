import TemplateForm from '@/components/TemplateForm';

export default function NewInterviewPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">New interview</h1>
        <p className="mt-1 text-muted">Describe the interview you want to practise. You can reuse it as many times as you like.</p>
      </div>
      <TemplateForm />
    </div>
  );
}
