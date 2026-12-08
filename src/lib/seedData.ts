import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { SiteSettings } from '../types/portal';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_maharashtra_digital_1796736447289.jpg';
export const AGRI_IMAGE_PATH = '/src/assets/images/category_agri_services_1796736448791.jpg';
export const DIGITAL_IMAGE_PATH = '/src/assets/images/category_digital_services_1796736447771.jpg';
export const OFFICER_BANNER_PATH = '/src/assets/images/officer_network_banner_1796736447984.jpg';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  portalTitle: 'महाडिजिटल सेवा',
  heroHeadline: 'महाराष्ट्राच्या प्रत्येक तालुक्यात डिजिटल सेवा व आधुनिक कृषी उत्पादने',
  heroSubheadline:
    'शासकीय व नागरी डिजिटल सेवा, प्रगत शेती उपाययोजना, थेट तालुका प्रतिनिधी संपर्क आणि प्रत्येक ऑर्डरची रिअल-टाइम स्थिती एकाच सुरक्षित पोर्टलवर.',
  supportPhone: '+91 98220 12345',
  supportEmail: 'support@mahadigitalseva.in',
  aboutText:
    'संपूर्ण महाराष्ट्रातील ३६ जिल्हे आणि ३५८+ तालुक्यांमध्ये अधिकृत सेल्स ऑफिसर नेटवर्कद्वारे शेतकरी व नागरिकांपर्यंत विश्वासार्ह डिजिटल आणि कृषी सेवा पोहोचवण्याचे आमचे ध्येय आहे.',
};

export function resolveProductImage(imageKey?: string): string {
  if (imageKey === 'agri') return AGRI_IMAGE_PATH;
  if (imageKey === 'digital') return DIGITAL_IMAGE_PATH;
  return DIGITAL_IMAGE_PATH;
}

export async function seedInitialCatalogByAdmin(): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const categories = [
    {
      id: 'cat_agri',
      name: 'शेती सेवा व उत्पादने',
      slug: 'sheti-seva',
      description: 'माती परीक्षण, स्मार्ट सिंचन सल्ला, पीक विमा व प्रगत कृषी किट्स.',
      order: 1,
      isActive: true,
    },
    {
      id: 'cat_digital',
      name: 'डिजिटल सेवा',
      slug: 'digital-seva',
      description: 'ऑनलाईन दस्तऐवज, पॅन/पासपोर्ट मदत, ई-केवायसी व डिजिटल केंद्र सेवा.',
      order: 2,
      isActive: true,
    },
    {
      id: 'cat_business',
      name: 'व्यवसाय व जीएसटी सेवा',
      slug: 'vyavsay-gst',
      description: 'उद्यम नोंदणी, शॉप अ‍ॅक्ट, जीएसटी व डिजिटल ब्रँडिंग सेवा.',
      order: 3,
      isActive: true,
    },
  ];

  for (const cat of categories) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      order: cat.order,
      isActive: cat.isActive,
      createdAt: now,
      updatedAt: now,
    });
  }

  const products = [
    {
      id: 'prod_soil_kit',
      title: 'डिजिटल माती परीक्षण व पीक सल्ला किट',
      categoryId: 'cat_agri',
      categoryName: 'शेती सेवा व उत्पादने',
      shortDesc: 'शेतजमिनीचा pH, NPK अहवाल आणि हंगामनिहाय खत नियोजन तज्ज्ञ सल्ल्यासह.',
      description:
        'महाराष्ट्रातील शेतकऱ्यांसाठी अचूक माती परीक्षण सेवा. तालुका सेल्स ऑफिसर तुमच्या शेतातून नमुना संकलित करतात आणि ४८ तासांत डिजिटल पीक पोषण अहवाल मिळतो.',
      price: 1200,
      officerCommission: 240,
      deliveryTime: '२ ते ३ दिवस',
      features: ['NPK व सेंद्रिय कर्ब तपासणी', 'मराठी डिजिटल PDF अहवाल', 'तालुका प्रतिनिधी भेट'],
      imageKey: 'agri',
      isActive: true,
    },
    {
      id: 'prod_drip_automation',
      title: 'स्मार्ट ठिबक सिंचन नियंत्रण पॅकेज',
      categoryId: 'cat_agri',
      categoryName: 'शेती सेवा व उत्पादने',
      shortDesc: 'मोबाईलवरून मोटार पंप नियंत्रण, व्होल्टेज सुरक्षा आणि पाणी वेळापत्रक.',
      description:
        'पिकांना अचूक वेळेवर पाणी देण्यासाठी ऑटो-टायमर व मोबाईल अलर्ट प्रणाली. १ वर्षाची वॉरंटी आणि तालुका स्तरावर इन्स्टॉलेशन मदत.',
      price: 4500,
      officerCommission: 650,
      deliveryTime: '३ ते ५ दिवस',
      features: ['मोबाईल अ‍ॅप व SMS नियंत्रण', 'ड्राय-रन व फेज प्रोटेक्शन', '१ वर्ष सर्व्हिस सपोर्ट'],
      imageKey: 'agri',
      isActive: true,
    },
    {
      id: 'prod_eseva_combo',
      title: 'संपूर्ण डिजिटल नागरिक सेवा पॅक',
      categoryId: 'cat_digital',
      categoryName: 'डिजिटल सेवा',
      shortDesc: 'पॅन कार्ड, उत्पन्न/जात प्रमाणपत्र मार्गदर्शन, ७/१२ डिजिटल प्रत व ई-केवायसी.',
      description:
        'नागरिकांसाठी जलद व पारदर्शक डिजिटल दस्तऐवज प्रक्रिया. सर्व कागदपत्रांची पडताळणी तालुका सेल्स ऑफिसरमार्फत केली जाते.',
      price: 499,
      officerCommission: 120,
      deliveryTime: '२४ ते ४८ तास',
      features: ['दस्तऐवज स्कॅनिंग व अपलोड', 'रिअल-टाइम ऑर्डर ट्रॅकिंग', 'SMS स्थिती अपडेट्स'],
      imageKey: 'digital',
      isActive: true,
    },
    {
      id: 'prod_udyam_shop',
      title: 'उद्यम आधार + शॉप अ‍ॅक्ट डिजिटल नोंदणी',
      categoryId: 'cat_business',
      categoryName: 'व्यवसाय व जीएसटी सेवा',
      shortDesc: 'लघु उद्योग, दुकान व कृषी व्यवसाय सुरू करण्यासाठी अधिकृत नोंदणी पॅकेज.',
      description:
        'ग्रामीण व शहरी उद्योजकांसाठी संपूर्ण ऑनलाईन व्यवसाय नोंदणी, प्रमाणपत्र डाऊनलोड आणि बँक कर्ज पात्रता दस्तऐवज संच.',
      price: 999,
      officerCommission: 250,
      deliveryTime: '१ ते २ दिवस',
      features: ['अधिकृत MSME प्रमाणपत्र', 'दुकान नोंदणी मार्गदर्शन', 'प्रिंटेड प्रत व PDF'],
      imageKey: 'digital',
      isActive: true,
    },
  ];

  for (const prod of products) {
    batch.set(doc(db, 'products', prod.id), {
      title: prod.title,
      categoryId: prod.categoryId,
      categoryName: prod.categoryName,
      shortDesc: prod.shortDesc,
      description: prod.description,
      price: prod.price,
      officerCommission: prod.officerCommission,
      deliveryTime: prod.deliveryTime,
      features: prod.features,
      imageKey: prod.imageKey,
      isActive: prod.isActive,
      createdAt: now,
      updatedAt: now,
    });
  }

  const updates = [
    {
      id: 'upd_kharif_2026',
      title: 'खरीप हंगाम २०२६ — माती परीक्षण व बियाणे मार्गदर्शन मोहीम सुरू',
      summary: 'सर्व ३६ जिल्ह्यांमधील तालुका सेल्स ऑफिसरकडे माती परीक्षण नमुना संकलन बुकिंग सुरू झाले आहे.',
      category: 'शेती सेवा',
      isActive: true,
    },
    {
      id: 'upd_instant_tracking',
      title: 'प्रत्येक ऑर्डरसाठी थेट रिअल-टाइम ट्रॅकिंग पोर्टल कार्यान्वित',
      summary: 'ग्राहक आता त्यांचा Order ID टाकून अर्जाची सद्यस्थिती आणि तालुका प्रतिनिधी माहिती तात्काळ पाहू शकतात.',
      category: 'डिजिटल सेवा',
      isActive: true,
    },
  ];

  for (const upd of updates) {
    batch.set(doc(db, 'updates', upd.id), {
      title: upd.title,
      summary: upd.summary,
      category: upd.category,
      isActive: upd.isActive,
      createdAt: now,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'site_settings', 'main'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories/products/updates');
  }
}
