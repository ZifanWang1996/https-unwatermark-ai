'use client';

import { useState, type FormEvent } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Container, Section } from '../Layout';
import { uiStringsFor } from '../../lib/ui-strings';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

// A support ticket beside the details needed to diagnose a repair.
export default function ContactPage({content, config}: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setStatus('');
    try {
      const response = await fetch('/api/_site/contact', {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({email: fields.get('email'), message: fields.get('message')})});
      if (response.ok && (await response.json()).ok === true) {
        form.reset();
        setStatus(t.contactSent);
      } else setStatus(response.status === 429 ? t.contactLimited : t.contactFailed);
    } catch { setStatus(t.contactFailed); }
    finally { setPending(false); }
  }
  return <><SiteHeader config={config}/><main id="main-content"><Container className="contact-page">
    <h1>{content.h1}</h1><p className="repair-lead"><CopyText text={content.heroText}/></p>
    <div className="contact-grid">
      <form className="contact-ticket" data-shipsite-contact onSubmit={send} aria-busy={pending}>
        <label>{t.contactEmail}<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
        <label>{t.contactMessage}<textarea name="message" required maxLength={5000} rows={7}/></label>
        <button type="submit" disabled={pending}>{pending ? t.contactSending : t.contactSend}</button>
        <p data-shipsite-status role="status" aria-live="polite">{status}</p>
      </form>
      <div>{content.sections?.map(section => <Section key={section.id} id={section.id} title={section.title} lead={<CopyText text={section.body}/>}>
        {section.items?.map(item => <div className="contact-detail" key={item.title}><h3>{item.title}</h3><p><CopyText text={item.body}/></p></div>)}
      </Section>)}</div>
    </div>
  </Container></main><SiteFooter config={config}/></>;
}
