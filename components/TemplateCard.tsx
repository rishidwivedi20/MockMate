import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { SENIORITIES, typeMeta } from '@/lib/constants';
import type { InterviewTemplate } from '@/lib/types';

export default function TemplateCard({ template }: { template: InterviewTemplate }) {
  const type = typeMeta(template.interview_type);
  const seniority = SENIORITIES.find(s => s.value === template.seniority)?.label;

  return (
    <Link href={`/interviews/${template.id}`} className="card-pop lift flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-4 pb-3" style={{ backgroundColor: type.color }}>
        <span className="chip border-ink/30 bg-card/70">{type.label}</span>
        <span className="flex items-center gap-1 text-xs font-semibold">
          <Clock className="size-3.5" /> {template.duration} min
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 border-t-2 border-ink px-5 py-4">
        <h3 className="text-lg leading-snug font-bold">{template.title}</h3>
        <p className="text-sm text-muted">
          {seniority} · {template.role}
          {template.company ? ` · ${template.company}` : ''}
        </p>
        <div className="mt-auto flex items-center justify-between pt-3 text-sm">
          <span className="text-muted">with {template.interviewer_name}</span>
          <span className="flex items-center gap-1 font-semibold">
            Practice <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
