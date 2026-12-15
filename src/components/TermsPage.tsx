import React from 'react';
import { AppView, Lang } from '../data/digiwebStore';

interface TermsPageProps {
  lang: Lang;
  brandTitle: string;
  onSwitchView: (view: AppView) => void;
  onOpenCookieSettings: () => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({
  lang,
  brandTitle,
  onSwitchView,
  onOpenCookieSettings,
}) => {
  const isMr = lang === 'mr';

  const sections = isMr
    ? [
        {
          icon: 'fa-solid fa-file-contract',
          title: '१. सेवा वापरण्याच्या अटी व शर्ती',
          body: `${brandTitle} पोर्टलवरील वेबसाईट डेव्हलपमेंट, डिजिटल टूल्स, सॉफ्टवेअर लिंक्स आणि सेल्स मॅनेजमेंट सेवा केवळ कायदेशीर व व्यावसायिक वापरासाठी आहेत. ग्राहकाने चौकशी किंवा ऑर्डर देताना अचूक नाव, मोबाईल क्रमांक व जिल्ह्याची माहिती देणे आवश्यक आहे.`,
        },
        {
          icon: 'fa-solid fa-cloud-arrow-down',
          title: '२. सॉफ्टवेअर डाउनलोड व लायसन्स धोरण',
          body: 'पोर्टलवर उपलब्ध असलेले सॉफ्टवेअर टूल्स अधिकृत लिंकद्वारे (Google Drive / HTTPS) दिले जातात. अनधिकृत पुनर्वापर, कोडिंगमध्ये फेरफार किंवा फसवणुकीसाठी वापर करण्यास मनाई आहे. काही पॅकेजेससाठी पॅकेजनुसार वार्षिक देखभाल किंवा कस्टमायझेशन शुल्क लागू राहू शकते.',
        },
        {
          icon: 'fa-solid fa-user-shield',
          title: '३. सेल्स ऑफिसर नियम व कमिशन (१०%)',
          body: 'सेल्स ऑफिसर नोंदणी Admin मंजुरीनंतर व खाते सक्रिय (Active) केल्यावर कार्यान्वित होते. मंजूर केलेल्या विक्रीवर ठरलेले १०% कमिशन ऑफिसर वॉलेटमध्ये जमा केले जाते. सेल्स ऑफिसरचा प्रवेश फक्त स्वतःच्या डॅशबोर्डपुरता मर्यादित राहतो.',
        },
        {
          icon: 'fa-solid fa-cookie-bite',
          title: '४. गोपनीयता, डेटा सुरक्षा व कुकी धोरण',
          body: 'तुमची चौकशी व संपर्क माहिती केवळ सेवा देण्यासाठी वापरली जाते आणि कोणत्याही तृतीय-पक्षास विकली जात नाही. पोर्टल कार्यप्रणालीसाठी आवश्यक ब्राउझर स्टोरेज व (तुमच्या संमतीने) Google Analytics कुकीज वापरल्या जातात. तुम्ही कधीही तुमची कुकी पसंती बदलू शकता.',
        },
        {
          icon: 'fa-solid fa-ban',
          title: '५. स्पॅम प्रतिबंध व सुरक्षित वापर',
          body: 'बनावट चौकशी, ऑटोमेटेड बॉट सबमिशन किंवा वारंवार स्पॅम विनंत्या आढळल्यास आमची सुरक्षा प्रणाली अशा विनंत्या तात्पुरत्या ब्लॉक करते.',
        },
      ]
    : [
        {
          icon: 'fa-solid fa-file-contract',
          title: '1. Terms of Portal & Service Usage',
          body: `All custom web development, digital tools, software download links, and sales management services offered on ${brandTitle} are intended strictly for lawful business and institutional operations. Users must submit accurate name, phone number, and district details when requesting services.`,
        },
        {
          icon: 'fa-solid fa-cloud-arrow-down',
          title: '2. Software Downloads & Licensing',
          body: 'Software packages linked through the portal are provided exclusively via verified HTTPS / Google Drive links. Unauthorized redistribution, reverse engineering, or misuse is prohibited. Customizations and annual support are governed by the selected business package.',
        },
        {
          icon: 'fa-solid fa-user-shield',
          title: '3. Taluka Sales Officer Policy & Commission',
          body: 'Sales Officer accounts require Admin approval and active status before submitting sales entries. Approved work credits 10% commission to the officer wallet until settled by Admin. Officer access is strictly scoped to their own dashboard.',
        },
        {
          icon: 'fa-solid fa-cookie-bite',
          title: '4. Privacy, Data Protection & Cookie Policy',
          body: 'Inquiry details are used solely to deliver requested services and are never sold to third parties. Essential storage keeps your portal session responsive, while Google Analytics runs only after you grant explicit consent.',
        },
        {
          icon: 'fa-solid fa-ban',
          title: '5. Anti-Spam & Abuse Safeguards',
          body: 'Automated form submissions, invalid contact data, or repeated rapid inquiries are automatically throttled to keep service response times fast for genuine customers.',
        },
      ];

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh]">
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#F26A1B] uppercase tracking-wide mb-1">
              {isMr ? 'कायदेशीर माहिती व गोपनीयता' : 'Legal & Privacy'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-khand">
              {isMr ? 'अटी व शर्ती आणि गोपनीयता धोरण' : 'Terms & Conditions and Privacy Policy'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {isMr
                ? 'अंतिम अद्यतन: डिसेंबर २०२६ · सर्व सेवा व वापरकर्त्यांसाठी लागू'
                : 'Last updated: December 2026 · Applicable to all portal visitors and partners'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCookieSettings}
              className="min-h-[42px] px-4 py-2 bg-[#EBF4FF] hover:bg-sky-100 text-[#1E74C5] border border-[#1E74C5]/30 text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
            >
              <i className="fa-solid fa-cookie-bite mr-1.5" />
              {isMr ? 'कुकी पसंती बदला' : 'Cookie Preferences'}
            </button>
            <button
              type="button"
              onClick={() => onSwitchView('home')}
              className="min-h-[42px] px-4 py-2 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
            >
              {isMr ? 'मुखपृष्ठावर जा' : 'Back to Home'}
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        {sections.map((sec) => (
          <article
            key={sec.title}
            className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs"
          >
            <h2 className="text-lg sm:text-xl font-bold text-[#0F294A] font-khand mb-2 flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#EBF4FF] text-[#1E74C5] inline-flex items-center justify-center text-sm shrink-0">
                <i className={sec.icon} />
              </span>
              <span>{sec.title}</span>
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec.body}</p>
          </article>
        ))}
      </section>
    </main>
  );
};
