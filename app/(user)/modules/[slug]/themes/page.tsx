import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import SleepThemePicker from '@/components/sleep/SleepThemePicker';
import { canOpenModule } from '@/lib/billing/access';
import { packagesPath } from '@/lib/billing/catalog';
import { isReflectionLesson, loadModule, reflectionDomainFromSteps } from '@/lib/modules';
import { getSessionUserFromCookies } from '@/lib/sessionFromCookies';

export const metadata: Metadata = {
  title: 'Choose a Reflection Theme',
};

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUserFromCookies();
  if (!user) redirect('/login');
  const access = await canOpenModule(user.id, slug, await cookies());
  if (!access.open) redirect(packagesPath(slug));
  const result = await loadModule(slug);
  if ('missing' in result || !result.module) notFound();
  const lesson = result.module.lessons.find((item) => isReflectionLesson(item.steps));
  if (!lesson) notFound();
  return (
    <SleepThemePicker
      domain={reflectionDomainFromSteps(lesson.steps)}
      lessonPath={`/modules/${slug}`}
      eyebrow={result.module.title}
      heading="Choose one theme"
      intro={
        lesson.description ??
        'Choose one theme and one statement. The guided reflection uses that theme for the still-frame, the rating, and the breathing sequence.'
      }
    />
  );
}
