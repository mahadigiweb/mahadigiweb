import React from 'react';
import { AppView, Lang } from '../data/digiwebStore';

interface NotFoundPageProps {
  lang: Lang;
  onSwitchView: (view: AppView) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ lang, onSwitchView }) => {
  const isMr = lang === 'mr';

  return (
    <main className="bg-[#F6F8FB] min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm max-w-lg w-full p-7 sm:p-10 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFF5EE] border border-[#F26A1B]/30 text-[#F26A1B] flex items-center justify-center mx-auto mb-4">
          <i className="fa-solid fa-compass text-3xl" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1E74C5] font-en mb-1">
          Error 404
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-khand mb-2">
          {isMr ? 'हे पृष्ठ सापडले नाही (Page Not Found)' : 'Page Not Found'}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {isMr
            ? 'तुम्ही शोधत असलेली लिंक चुकीची असू शकते किंवा काढली गेली असावी. खालीलपैकी योग्य पर्याय निवडून पोर्टलवर परत जा.'
            : 'The link you visited may be mistyped, moved, or unavailable. Choose one of our main portal sections below.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <button
            type="button"
            onClick={() => onSwitchView('home')}
            className="min-h-[44px] px-4 py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <i className="fa-solid fa-house" />
            <span>{isMr ? 'मुख्य पृष्ठावर जा' : 'Go to Home'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('services')}
            className="min-h-[44px] px-4 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <i className="fa-solid fa-briefcase" />
            <span>{isMr ? 'आपल्या सेवा पहा' : 'Explore Services'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#1E74C5] pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => onSwitchView('demos')}
            className="hover:underline cursor-pointer py-1"
          >
            {isMr ? 'लाईव्ह डेमो' : 'Live Demos'}
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('pricing')}
            className="hover:underline cursor-pointer py-1"
          >
            {isMr ? 'पॅकेजेस' : 'Pricing'}
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('terms')}
            className="hover:underline cursor-pointer py-1"
          >
            {isMr ? 'अटी व शर्ती' : 'Terms & Privacy'}
          </button>
        </div>
      </div>
    </main>
  );
};
