import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Container, Section } from '../Layout';
import { uiStringsFor } from '../../lib/ui-strings';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export function PolicyLayout({content, config}: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const index = content.sections?.map(section => (
    <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>
  ));
  const sections = content.sections?.map(section => (
    <Section key={section.id} id={section.id} title={section.title} lead={<CopyText text={section.body}/>}/>
  ));
  return <><SiteHeader config={config}/><main id="main-content"><Container className="inner-page"><article>
    <h1>{content.h1}</h1><p className="inner-lead"><CopyText text={content.heroText}/></p>
    <div className="policy-grid">
      <nav aria-label={t.policyContents}><ul>{index}</ul><a href="/#tool">{t.policyEditor}</a></nav>
      <div className="policy-text">{sections}</div>
    </div>
  </article></Container></main><SiteFooter config={config}/></>;
}
