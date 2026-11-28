import { notFound, redirect } from 'next/navigation';
import { auth, currentUser } from '@clerk/nextjs/server';
import InterviewRoom from '@/components/InterviewRoom';
import { getInterview, getTemplate } from '@/lib/data';

export default async function InterviewRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const interview = await getInterview(id, userId);
  if (!interview) notFound();
  // Interviews can only be taken once; anything past "scheduled" goes to its report.
  if (interview.status !== 'scheduled') redirect(`/interview/${id}/report`);

  const [template, user] = await Promise.all([
    interview.template_id ? getTemplate(interview.template_id, userId) : null,
    currentUser(),
  ]);
  if (!template) notFound();

  return (
    <InterviewRoom
      interviewId={interview.id}
      title={template.title}
      role={template.role}
      interviewerName={template.interviewer_name}
      candidateName={user?.firstName || 'You'}
      candidateImage={user?.imageUrl || ''}
      durationMinutes={template.duration}
      questionCount={interview.question_plan.length}
    />
  );
}
