import { useState } from 'react';
import { subscribeNewsletter } from '../lib/newsletter';
import { FaArrowRight, FaCheck } from 'react-icons/fa6';

import { useT } from '../i18n/LanguageContext';


export default function NewsletterForm({ compact = false }) {
  const [email, setEmail] = useState('');
  const t = useT();
  const [status, setStatus] = useState('idle'); // idle | sending | done | error

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setStatus('sending');
    try {
      const ok = await subscribeNewsletter({ email, source: 'footer' });
      if (ok) {
        setStatus('done');
        setEmail('');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  return (
    <form className="newsletter-form" onSubmit={onSubmit}>
      {!compact && <label htmlFor="newsletter-email" className="visually-hidden">{t('newsletter.email')}</label>}
      <input
        id="newsletter-email"
        type="email"
        required
        placeholder={t('newsletter.emailPlaceholder')}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={status === 'sending' || status === 'done'}
      />
      <button type="submit" disabled={status === 'sending' || status === 'done'} aria-label={t('newsletter.subscribe')}>
        {status === 'done' ? <FaCheck size={14} /> : <FaArrowRight size={14} />}
      </button>
    </form>
  );
}
