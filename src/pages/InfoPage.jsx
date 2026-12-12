import { useT } from '../lib/i18n.js'

/**
 * Shared shell for the security / privacy / terms pages: a full-bleed editorial layout
 * with no card wrapper and no back button (the logo and the footer already
 * navigate home). All copy lives in the i18n dictionary, so ID / ENG is instant.
 */
const PAGES = {
  security: {
    title: 'sec.title',
    lead: 'sec.lead',
    sections: [
      { h: 'sec.s1.h', p: ['sec.s1.p1', 'sec.s1.p2'], b: ['sec.s1.b1', 'sec.s1.b2', 'sec.s1.b3'] },
      { h: 'sec.s2.h', p: ['sec.s2.p1', 'sec.s2.p2'], b: ['sec.s2.b1', 'sec.s2.b2', 'sec.s2.b3'] },
      { h: 'sec.s3.h', p: ['sec.s3.p1', 'sec.s3.p2'], b: ['sec.s3.b1', 'sec.s3.b2', 'sec.s3.b3'] },
      { h: 'sec.s4.h', p: ['sec.s4.p1', 'sec.s4.p2'], b: ['sec.s4.b1', 'sec.s4.b2', 'sec.s4.b3'] },
      { h: 'sec.s5.h', p: ['sec.s5.p1', 'sec.s5.p2'], b: ['sec.s5.b1', 'sec.s5.b2', 'sec.s5.b3'] },
      { h: 'sec.s6.h', p: ['sec.s6.p1'], b: ['sec.s6.b1', 'sec.s6.b2', 'sec.s6.b3', 'sec.s6.b4', 'sec.s6.b5'] },
    ],
  },
  privacy: {
    title: 'priv.title',
    lead: 'priv.lead',
    sections: [
      { h: 'priv.s1.h', p: ['priv.s1.p1'], b: ['priv.s1.b1', 'priv.s1.b2', 'priv.s1.b3'] },
      { h: 'priv.s2.h', p: ['priv.s2.p1'], b: ['priv.s2.b1', 'priv.s2.b2', 'priv.s2.b3'] },
      { h: 'priv.s3.h', p: ['priv.s3.p1', 'priv.s3.p2'] },
      { h: 'priv.s4.h', p: ['priv.s4.p1'], externalLink: { text: 'priv.s4.link', href: 'https://formspree.io/legal/privacy-policy/' } },
      { h: 'priv.s5.h', p: ['priv.s5.p1'] },
      { h: 'priv.s6.h', p: ['priv.s6.p1'] },
    ],
  },
  terms: {
    title: 'terms.title',
    lead: 'terms.lead',
    sections: [
      { h: 'terms.s1.h', p: ['terms.s1.p1'] },
      { h: 'terms.s2.h', p: ['terms.s2.p1'], b: ['terms.s2.b1', 'terms.s2.b2', 'terms.s2.b3', 'terms.s2.b4'] },
      { h: 'terms.s3.h', p: ['terms.s3.p1', 'terms.s3.p2'] },
      { h: 'terms.s4.h', p: ['terms.s4.p1'], b: ['terms.s4.b1', 'terms.s4.b2', 'terms.s4.b3'] },
      { h: 'terms.s5.h', p: ['terms.s5.p1'] },
      { h: 'terms.s6.h', p: ['terms.s6.p1'] },
    ],
  },
}

export default function InfoPage({ pageId }) {
  const { t } = useT()
  const page = PAGES[pageId] || PAGES.security

  return (
    <div className="w-full bg-[#F8FAFC]">
      <article className="mx-auto w-full max-w-[1400px] px-6 py-12 text-left md:px-12 md:py-16">
        <h1 className="mb-3 text-[32px] font-extrabold tracking-tight text-[#0F172A] md:text-[38px]">{t(page.title)}</h1>
        <p className="mb-10 max-w-4xl text-[16.5px] leading-relaxed text-[#475569]">{t(page.lead)}</p>

        <div className="max-w-4xl space-y-8">
          {page.sections.map((s) => (
            <section key={s.h}>
              <h2 className="mb-2.5 text-[20px] font-bold text-[#0F172A]">{t(s.h)}</h2>
              {s.p.map((k) => (
                <p key={k} className="mb-3 text-[15.5px] leading-relaxed text-[#334155] last:mb-0">
                  {t(k)}
                </p>
              ))}
              {s.externalLink && (
                <a
                  href={s.externalLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex text-[15px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
                >
                  {t(s.externalLink.text)}
                </a>
              )}
              {s.b && (
                <ul className="ml-5 list-disc space-y-1.5 text-[15.5px] leading-relaxed text-[#334155] marker:text-[#2563EB]">
                  {s.b.map((k) => (
                    <li key={k}>{t(k)}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </article>
    </div>
  )
}
