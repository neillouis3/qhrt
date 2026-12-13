import SiteFooterView from '@/components/layout/SiteFooterView';
import { getSiteContent } from '@/lib/siteContent';

/** Footer for the public pages. Wording comes from Site content in the admin. */
export default async function SiteFooter({ homeHref = '/' }: { homeHref?: string }) {
  const content = await getSiteContent();
  return (
    <SiteFooterView
      homeHref={homeHref}
      copy={{
        brand: content.text('footer.brand'),
        back: content.text('footer.back'),
        links: [
          { name: content.text('footer.about'), path: '/about' },
          { name: content.text('footer.pricing'), path: '/#pricing' },
          { name: content.text('footer.faq'), path: '/faq' },
          { name: content.text('footer.testimonials'), path: '/testimonials' },
          { name: content.text('footer.privacy'), path: '/privacy' },
          { name: content.text('footer.terms'), path: '/terms' },
          { name: content.text('footer.contact'), path: '/contact' },
        ],
      }}
    />
  );
}
