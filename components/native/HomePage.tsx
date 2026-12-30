import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Container, Section, Points, Closing } from '../Layout';
import { uiStringsFor } from '../../lib/ui-strings';
import type { NativeRouteProps } from './registry';
import { CopyText } from './CopyText';
import { PhotoEditor } from './PhotoEditor';
import { BatchEditor } from './BatchEditor';

export default function HomePage({ content, config }: NativeRouteProps) {
  const action = content.ctas?.[0];
  return <><SiteHeader config={config}/><main id="main-content">
    <Container className="repair-home">
      <h1>{content.h1}</h1>
      <p className="repair-lead"><CopyText text={content.heroText} /></p>
      {content.sections?.map(section => {
        if (section.id === 'tool') return <section key={section.id} id={section.id} className="repair-bench" aria-label={section.title}><PhotoEditor t={uiStringsFor(config.language)} /><p>{<CopyText text={section.body} />}</p><p><a href="#batch-repair">Batch repair</a></p></section>;

        if (section.id === 'closing') return <div key={section.id}>
          <Section id="portrait-practice" title="Try the Space Shuttle portrait at the same zoom">
            <p>In the <a href="#tool">watermark remover</a>, choose “Try example: Space Shuttle portrait”. Brush over one letter and press Repair photo. For a Before/After check, switch between Original and Repaired without changing the zoom.</p>
          </Section>
          <Section id="missed-edge" title="If part of a letter remains, cover just the missed edge">
            <p>Open More options and shrink the brush. Add a short stroke along the remaining sliver, then press Repair photo again.</p>
          </Section>
          <Section id="fine-detail" title="If fine detail turns blurry, stop widening the selection">
            <p>Local repair blends nearby pixels. If a seam looks soft, try a narrower selection. If the mark hides detail you need, switch to an unmarked photo you own or have permission to edit.</p>
          </Section>
          {content.faq?.length ? <Section id="faq" title={uiStringsFor(config.language).photoFaq}>
            {content.faq.map(item => <details key={item.question}><summary>{item.question}</summary><p><CopyText text={item.answer} /></p></details>)}
          </Section> : null}
          <Closing id={section.id} title={section.title} line={<CopyText text={section.body} />} action={action && <a href="#tool">{action.label}</a>} />
        </div>;
        return <Section key={section.id} id={section.id} title={section.title} lead={<CopyText text={section.body} />}>
          {section.steps?.length ? <Points items={section.steps.map(item => ({ title: item.title, text: <CopyText text={item.body} /> }))} ordered /> : null}
          {section.items?.length ? <Points items={section.items.map(item => ({ title: item.title, text: <CopyText text={item.body} /> }))} /> : null}
        </Section>;
      })}
    </Container>
    <BatchEditor />
  </main><SiteFooter config={config}/></>;
}
