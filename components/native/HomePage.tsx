import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Container, Section, Points, Closing } from '../Layout';
import { uiStringsFor } from '../../lib/ui-strings';
import type { NativeRouteProps } from './registry';
import { CopyText } from './CopyText';
import { PhotoEditor } from './PhotoEditor';

export default function HomePage({ content, config }: NativeRouteProps) {
  const action = content.ctas?.[0];
  return <><SiteHeader config={config}/><main id="main-content">
    <Container className="repair-home">
      <h1>{content.h1}</h1>
      <p className="repair-lead"><CopyText text={content.heroText} /></p>
      {content.sections?.map(section => {
        if (section.id === 'tool') return <section key={section.id} id={section.id} className="repair-bench" aria-label={section.title}><PhotoEditor t={uiStringsFor(config.language)} /><p>{<CopyText text={section.body} />}</p></section>;
        if (section.id === 'closing' && action) return <Closing key={section.id} id={section.id} title={section.title} line={<CopyText text={section.body} />} action={<a href={action.href}>{action.label}</a>} />;
        return <Section key={section.id} id={section.id} title={section.title} lead={<CopyText text={section.body} />}>
          {section.steps?.length ? <Points items={section.steps} ordered /> : null}
          {section.items?.length ? <Points items={section.items} /> : null}
        </Section>;
      })}
    </Container>
  </main><SiteFooter config={config}/></>;
}
