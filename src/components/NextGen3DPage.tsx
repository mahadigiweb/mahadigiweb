import React, { useState } from 'react';
import {
  Lang,
  NEXTGEN_3D_HTML_PATH,
  buildNextGen3DWhatsAppShareUrl,
} from '../data/digiwebStore';

interface NextGen3DPageProps {
  lang: Lang;
  brandTitle: string;
}

export const NextGen3DPage: React.FC<NextGen3DPageProps> = ({
  lang,
  brandTitle,
}) => {
  const isMr = lang === 'mr';
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'portal' | 'standalone' | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const independentPageUrl = origin ? `${origin}/?view=contact` : '/?view=contact';
  const standaloneHtmlUrl = origin
    ? `${origin}${NEXTGEN_3D_HTML_PATH}`
    : NEXTGEN_3D_HTML_PATH;

  const whatsappShareHref = buildNextGen3DWhatsAppShareUrl(
    brandTitle,
    independentPageUrl,
    lang
  );

  const handleCopyUrl = async (url: string, mode: 'portal' | 'standalone') => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopiedMode(mode);
        setTimeout(() => setCopiedMode(null), 2500);
      }
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: isMr
          ? `${brandTitle} — संपर्क व सॉफ्टवेअर सोल्युशन्स`
          : `${brandTitle} — Contact & Software Solutions`,
        text: isMr
          ? 'MahaDigiWeb Solution चे संपर्क पेज व सॉफ्टवेअर सोल्युशन्स पहा.'
          : 'Explore MahaDigiWeb Solution contact page and custom software solutions.',
        url: independentPageUrl,
      });
    } catch {
      // User dismissed native share dialog
    }
  };

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <main className="relative bg-[#020617] w-full">
      <iframe
        src={NEXTGEN_3D_HTML_PATH}
        title={isMr ? 'संपर्क — MahaDigiWeb Solution' : 'Contact — MahaDigiWeb Solution'}
        className="w-full h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] border-0 block bg-[#020617]"
        loading="eager"
      />

      {/* Compact Corner Floating Independent Share Control */}
      <div className="fixed left-4 bottom-20 lg:bottom-6 z-40 flex flex-col items-start gap-2">
        {shareMenuOpen && (
          <div className="bg-[#0F172A]/95 backdrop-blur-md border border-cyan-400/35 rounded-xl p-3 shadow-2xl w-64 space-y-2 text-white">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
              <span className="text-xs font-bold text-cyan-300">
                {isMr ? 'हा पेज स्वतंत्र शेअर करा' : 'Share This Page'}
              </span>
              <button
                type="button"
                onClick={() => setShareMenuOpen(false)}
                aria-label="Close share options"
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs cursor-pointer"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[38px] px-3 py-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              <i className="fa-brands fa-whatsapp text-base" />
              <span>{isMr ? 'WhatsApp वर शेअर करा' : 'Share on WhatsApp'}</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyUrl(independentPageUrl, 'portal')}
              className="w-full min-h-[38px] px-3 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <i
                className={`fa-solid ${
                  copiedMode === 'portal' ? 'fa-check text-emerald-400' : 'fa-link'
                }`}
              />
              <span>
                {copiedMode === 'portal'
                  ? isMr
                    ? 'लिंक कॉपी झाली!'
                    : 'Link Copied!'
                  : isMr
                  ? 'स्वतंत्र लिंक कॉपी करा'
                  : 'Copy Page Link'}
              </span>
            </button>

            {supportsNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="w-full min-h-[38px] px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <i className="fa-solid fa-share-nodes text-[#ffb347]" />
                <span>{isMr ? 'इतरत्र शेअर करा' : 'Share via Apps'}</span>
              </button>
            )}

            <a
              href={standaloneHtmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[38px] px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-slate-200 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              <i className="fa-solid fa-up-right-from-square text-cyan-300" />
              <span>{isMr ? 'स्वतंत्र टॅबमध्ये उघडा' : 'Open Standalone'}</span>
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShareMenuOpen((v) => !v)}
          className="min-h-[42px] px-3.5 py-2.5 bg-[#0F294A]/95 hover:bg-[#173d6e] text-white text-xs font-semibold rounded-full shadow-lg border border-cyan-400/40 inline-flex items-center gap-2 cursor-pointer transition-transform hover:scale-105"
        >
          <i className="fa-solid fa-share-nodes text-cyan-300 text-sm" />
          <span>{isMr ? 'पेज शेअर करा' : 'Share Page'}</span>
        </button>
      </div>
    </main>
  );
};
