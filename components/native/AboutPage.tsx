import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Container, Section, Points } from '../Layout';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export default function AboutPage({content, config}: NativeRouteProps) {
  const action = content.ctas?.[0];
  return <>
    <SiteHeader config={config}/>
    <main id="main-content">
      <Container className="inner-page about-page">
        <h1 className="text-display">{content.h1}</h1>
        <p className="inner-lead"><CopyText text={content.heroText}/></p>
        {content.sections?.map(section => (
          <Section key={section.id} id={section.id} title={section.title} lead={<CopyText text={section.body}/>}>
            {section.items && <Points items={section.items.map(item => ({title:item.title, text:<CopyText text={item.body}/>}))}/>}
          </Section>
        ))}
        {action && <a className="inner-action" href={action.href}>{action.label}</a>}
      </Container>
    </main>
    <SiteFooter config={config}/>
  </>;
}
