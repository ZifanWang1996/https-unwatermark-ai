import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Section } from '../Layout';
import { CopyText } from './CopyText';
import { uiStringsFor } from '../../lib/ui-strings';
import type { NativeRouteProps } from './registry';

export default function PricingPage({content, config}: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const action = content.ctas?.find(cta => cta.href === '/');
  return <>
    <SiteHeader config={config}/>
    <main id="main-content" className="pricing-page">
      <Section level={1} title={content.h1} lead={content.heroText}>
        <div>
          <p>Download one full-size PNG at a time for free. The planned paid tiers would let you mark each photo separately and download all the repaired PNGs in one ZIP.{' '}
            <a href="/#batch-repair">Try the batch editor with two practice photos</a>
          </p>
        </div>
      </Section>
      {content.sections?.map(section => {
          const table = section.table;
          const plans = section.items ?? [];
          return <Section key={section.id} id={section.id} title={section.title} lead={section.id === 'plans' ? t.pricingUnavailable : section.id === 'faq' ? undefined : <CopyText text={section.body}/> }>
            {section.id === 'plans' && <div className="ss-stack">
              {[[0], [1,2], [3,4]].map(([first, second]) => (
                <article className="ss-plan ss-flow" key={first}>
                  <h3>{plans[first]?.title}</h3>
                  <p><CopyText text={plans[first]?.body}/></p>
                  {second !== undefined && <p><CopyText text={plans[second]?.body}/></p>}
                  {first === 0 && action && <a className="inner-action" href={action.href}>{action.label}</a>}
                </article>
              ))}
            </div>}
            {table && <div className="pricing-table" role="region" aria-label={table.caption} tabIndex={0}>
              <table>
                <caption>{table.caption}</caption>
                <thead><tr>{table.columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{table.rows.map(row => <tr key={row.cells[0]}>{row.cells.map((cell,i) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>)}</tr>)}</tbody>
              </table>
              {table.lastCheckedAt && <time dateTime={table.lastCheckedAt}>{new Intl.DateTimeFormat(config.language,{dateStyle:'long',timeZone:'UTC'}).format(new Date(table.lastCheckedAt))}</time>}
            </div>}
            {section.id === 'faq' && content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><p><CopyText text={item.answer}/></p></details>)}
          </Section>;
      })}
    </main>
    <SiteFooter config={config}/>
  </>;
}
