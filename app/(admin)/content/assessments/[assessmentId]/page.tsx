import { redirect } from 'next/navigation';
import { QuestionnaireEditor } from '@/components/admin/content/assessments/QuestionnaireEditor';

export default async function AssessmentEditorPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  if (assessmentId === 'new') redirect('/content/assessments/new/details');
  return <QuestionnaireEditor />;
}
