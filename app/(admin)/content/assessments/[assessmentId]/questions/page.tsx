import { redirect } from 'next/navigation';

export default async function AssessmentQuestionsPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  redirect(assessmentId === 'new' ? '/content/assessments/new/details' : `/content/assessments/${assessmentId}`);
}
