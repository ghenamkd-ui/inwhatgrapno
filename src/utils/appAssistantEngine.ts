import type { User } from '../types';
import { isAdminOrAssistant, isPrimaryAdmin } from './api';

export type AppGuideNavTab =
  | 'feed'
  | 'reels'
  | 'chats'
  | 'studio'
  | 'oman-news'
  | 'innovations'
  | 'games'
  | 'challenges'
  | 'grap-ai'
  | 'profile'
  | 'admin';

export interface AssistantCommandResult {
  reply: string;
  navigateTo?: AppGuideNavTab;
  navigateLabel?: string;
  openCreateKind?: 'post' | 'reel' | 'story';
  toggleDark?: boolean;
}

export interface AppSpecSection {
  id: string;
  title: string;
  tab: AppGuideNavTab;
  badge: string;
  summary: string;
  specs: string[];
}

export const APP_SPECIFICATIONS: AppSpecSection[] = [
  {
    id: 'feed-reels',
    title: 'الرئيسية والريلز والقصص',
    tab: 'feed',
    badge: 'تواصل مرئي',
    summary: 'منصة نشر متكاملة تجمع المنشورات، الريلز بالتقليب العمودي، وقصص 24 ساعة مع تكبير الصور والفيديو.',
    specs: [
      'إعجاب، تعليقات تفاعلية، حفظ المنشورات، ومشاركة فورية في الدردشات',
      'تكبير وتفقد الوسائط بملء الشاشة',
      'رفع صور ومقاطع ريلز وقصص عالية الدقة',
    ],
  },
  {
    id: 'chats-streaks',
    title: 'الدردشة، المكالمات، وستريك سناب',
    tab: 'chats',
    badge: 'اتصال فوري',
    summary: 'محادثات خاصة وقروبات جماعية مع مكالمات صوت وفيديو ونظام ستريك يومي مثل سناب شات.',
    specs: [
      'رسائل نصية وصوتية وصور وفيديو وردود مباشرة وحالة الكتابة',
      'كاميرا الستريك اليومية لرفع عداد الأيام المتتالية ونقاط السناب',
      'مكالمات صوتية ومرئية مجانية ومباشرة داخل التطبيق',
    ],
  },
  {
    id: 'studio',
    title: 'استوديو التصاميم والعروض التقديمية بالأوامر',
    tab: 'studio',
    badge: 'بدون خادم خارجي',
    summary: 'مصمم متكامل للصور والفيديو والعروض التقديمية حتى 20 شريحة عبر أوامرك الفورية وتصدير PDF وWord.',
    specs: [
      'إنشاء فوري للعرض التقديمي على جهازك بدون أخطاء أو انتظار',
      'شريط أوامر مباشر لتعديل الشرائح: «ضيف لي... للشريحة»، تغيير الخلفية، إضافة شرائح، التكرار والتنسيق',
      'انتقالات بوربوينت احترافية وتصدير PDF وWord وPNG وفيديو WebM',
    ],
  },
  {
    id: 'biometric',
    title: 'الدخول السريع بالبصمة وتعدد الحسابات',
    tab: 'profile',
    badge: 'أمان عالي',
    summary: 'بعد تسجيل الدخول لأول مرة يمكنك تفعيل بصمة الإصبع أو الوجه للدخول لاحقاً بلمسة واحدة دون كلمة مرور.',
    specs: [
      'مفاتيح مرور مشفرة WebAuthn مرتبطة بحسابك وجهازك',
      'إدارة الحسابات المحفوظة والتبديل السريع بينها بضغطة زر',
      'حفظ نسخة احتياطية كاملة للحساب واستعادتها في أي وقت',
    ],
  },
  {
    id: 'games',
    title: 'ساحة الشطرنج 1v1 والمسابقات',
    tab: 'games',
    badge: 'لعب أونلاين',
    summary: 'غرف شطرنج 1 ضد 1 مع مكالمة صوتية مدمجة أثناء اللعب ومسابقات أسبوعية للمراكز الثلاثة الأولى.',
    specs: [
      'اللعب ضد صديق أونلاين أو ضد الكمبيوتر أو على نفس الجهاز',
      'غرف صوتية فورية داخل طاولة الشطرنج وتحديات على نقاط الصدارة',
      'مشاركة انتصاراتك مباشرة في الصفحة الرئيسية',
    ],
  },
  {
    id: 'oman-news',
    title: 'بوابة أخبار سلطنة عُمان',
    tab: 'oman-news',
    badge: 'تحديث مستمر',
    summary: 'متابعة أخبار الإجازات الرسمية، الاقتصاد، المجتمع، الثقافة، والرياضة في سلطنة عُمان.',
    specs: [
      'تصنيفات واضحة وبحث فوري في الأخبار العُمانية',
      'روابط ومصادر موثقة مع إمكانية مشاركة الخبر مع المجتمع',
    ],
  },
  {
    id: 'innovations',
    title: 'قسم الابتكارات العلمية',
    tab: 'innovations',
    badge: 'أفكار ومشاريع',
    summary: 'مساحة لعرض التجارب والابتكارات العلمية ومشاريع الطلبة والمبدعين ومناقشتها.',
    specs: [
      'نشر تفاصيل الابتكار والهدف والفئة العلمية والتصويت والمشاركة',
      'إمكانية اعتماد ومراجعة الابتكارات من الإدارة',
    ],
  },
  {
    id: 'challenges',
    title: 'التحديات المجتمعية وإعلان الفائزين',
    tab: 'challenges',
    badge: 'جوائز ونقاط',
    summary: 'تحديات دورية يشارك فيها الأعضاء بإبداعاتهم ويُعتمد الفائزون رسمياً مع مكافآت النقاط.',
    specs: [
      'رفع المشاركات والتفاعل والتشجيع داخل صفحة التحدي',
      'لوحة شرف دائمة للفائزين في كل تحدٍ',
    ],
  },
];

export function describeUserIdentity(me: User): string {
  const verifiedPart = me.isVerified ? ' (حساب موثّق بالشارة الزرقاء)' : '';
  if (isPrimaryAdmin(me)) {
    return `أنت رئيس التطبيق ${me.fullName} (@${me.username})${verifiedPart} ولك كامل الصلاحيات الإدارية.`;
  }
  if (me.role === 'assistant_admin') {
    return `أنت مساعد رئيس التطبيق ${me.fullName} (@${me.username})${verifiedPart} وتملك صلاحيات الإشراف وإدارة المحتوى.`;
  }
  return `أنت ${me.fullName} (@${me.username})${verifiedPart}.`;
}

function normalizeArabicText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

export function runAppAssistantCommand(rawInput: string, me: User): AssistantCommandResult {
  const text = rawInput.trim();
  const norm = normalizeArabicText(text);

  if (!norm) {
    return {
      reply: 'اكتب لي ما تريد فعله، مثل: «ادخلني إلى الألعاب» أو «ما مواصفات التطبيق؟».',
    };
  }

  // 1. Direct navigation triggers ("ادخلني إلى ...", "ودني ...", "افتح ...", "روح ...")
  const wantsNav =
    /(ادخلني|دخلني|ودني|خذني|افتح|انتقل|روح|اذهب|شغل|اريد ادخل|ابغى ادخل|ابا ادخل|وجهني|go to|open)/.test(
      norm
    ) || norm.split(/\s+/).length <= 3;

  if (/(العاب|الالعاب|لعبه|شطرنج|مسابقات|games|chess)/.test(norm) && wantsNav) {
    return {
      reply: 'تم! جاري إدخالك إلى قسم الألعاب وساحة الشطرنج 1v1 الآن.',
      navigateTo: 'games',
      navigateLabel: 'الألعاب',
    };
  }

  if (/(دردش|محادث|رسائل|قروب|ستريك|مكالم|سناب|chat|chats)/.test(norm) && wantsNav) {
    return {
      reply: 'تم! أنقلك الآن إلى قسم الدردشة والمحادثات والمكالمات.',
      navigateTo: 'chats',
      navigateLabel: 'الدردشة',
    };
  }

  if (/(ريلز|مقاطع|فيديوهات|reels)/.test(norm) && wantsNav) {
    return {
      reply: 'تم! جاري فتح شاشة الريلز التفاعلية الآن.',
      navigateTo: 'reels',
      navigateLabel: 'الريلز',
    };
  }

  if (
    /(تصاميم|استوديو|عرض تقديمي|عروض|شرائح|كانفا|بوربوينت|studio)/.test(norm) &&
    wantsNav &&
    !/كيف/.test(norm)
  ) {
    return {
      reply: 'تم! جاري فتح استوديو التصاميم والعروض التقديمية الآن.',
      navigateTo: 'studio',
      navigateLabel: 'التصاميم',
    };
  }

  if (/(اخبار|عمان|اجاز|oman|news)/.test(norm) && wantsNav && !/كيف/.test(norm)) {
    return {
      reply: 'تم! جاري فتح بوابة أخبار سلطنة عُمان الآن.',
      navigateTo: 'oman-news',
      navigateLabel: 'أخبار عُمان',
    };
  }

  if (/(ابتكار|علمي|ابتكارات|اختراع|innovations)/.test(norm) && wantsNav) {
    return {
      reply: 'تم! جاري فتح قسم الابتكارات العلمية الآن.',
      navigateTo: 'innovations',
      navigateLabel: 'الابتكارات العلمية',
    };
  }

  if (/(تحدي|تحديات|فائز|challenges)/.test(norm) && wantsNav && !/كيف/.test(norm)) {
    return {
      reply: 'تم! جاري فتح قسم التحديات المجتمعية الآن.',
      navigateTo: 'challenges',
      navigateLabel: 'التحديات',
    };
  }

  if (/(دليل|مواصفات|مقارنه|شرح التطبيق|guide)/.test(norm) && wantsNav && !/ما هي|اشرح/.test(norm)) {
    return {
      reply: 'تم! جاري فتح صفحة دليل التطبيق ومواصفاته الكاملة الآن.',
      navigateTo: 'grap-ai',
      navigateLabel: 'دليل التطبيق',
    };
  }

  if (
    /(حسابي|ملفي|بروفايل|اعدادات|البصمه|بصمه|profile)/.test(norm) &&
    wantsNav &&
    !/كيف/.test(norm)
  ) {
    return {
      reply: 'تم! جاري نقلك إلى صفحة حسابك الشخصي (حيث يمكنك أيضاً إدارة الدخول بالبصمة والنسخة الاحتياطية).',
      navigateTo: 'profile',
      navigateLabel: 'حسابي',
    };
  }

  if (/(رئيسيه|صفحه رئيسيه|منشورات|feed|home)/.test(norm) && wantsNav) {
    return {
      reply: 'تم! جاري العودة إلى الصفحة الرئيسية والقصص.',
      navigateTo: 'feed',
      navigateLabel: 'الرئيسية',
    };
  }

  if (/(اداره|لوحه التحكم|لوحه المدير|البلاغات|المساعدين|admin)/.test(norm) && wantsNav) {
    if (isAdminOrAssistant(me)) {
      return {
        reply: isPrimaryAdmin(me)
          ? 'حاضر يا رئيس التطبيق! جاري فتح لوحة الإدارة والتحكم الكامل.'
          : 'حاضر يا مساعد الرئيس! جاري فتح لوحة الإدارة والإشراف الآن.',
        navigateTo: 'admin',
        navigateLabel: 'لوحة الإدارة',
      };
    }
    return {
      reply: 'قسم الإدارة مخصص فقط لرئيس التطبيق ومساعديه، ولكن يمكنك الإبلاغ عن أي حساب من ملفه الشخصي ليصل للمدير فوراً.',
    };
  }

  // 2. Quick Create / Theme Actions
  if (/(انشر قصه|اضف قصه|نشر قصه|ستوري جديد|story)/.test(norm)) {
    return {
      reply: 'تم فتح نافذة إضافة قصة جديدة لمدة 24 ساعة.',
      openCreateKind: 'story',
    };
  }
  if (/(انشر ريلز|اضف ريلز|نشر ريلز|فيديو جديد)/.test(norm)) {
    return {
      reply: 'تم فتح نافذة نشر ريلز جديد.',
      openCreateKind: 'reel',
    };
  }
  if (/(انشر منشور|منشور جديد|اضف منشور|اكتب منشور)/.test(norm)) {
    return {
      reply: 'تم فتح نافذة إنشاء منشور جديد.',
      openCreateKind: 'post',
    };
  }
  if (/(وضع ليلي|وضع نهاري|دارك|مظهر|ثيم|dark mode)/.test(norm)) {
    return {
      reply: 'تم تبديل مظهر التطبيق بين الوضع الفاتح والليلي.',
      toggleDark: true,
    };
  }

  // 3. Identity & Role Check
  if (/(من انا|مكانتي|رتبتي|صلاحيات|موثق|رئيس|مساعد)/.test(norm)) {
    return {
      reply: `${describeUserIdentity(me)}\nيمكنني نقلك لأي قسم فوراً؛ فقط قل مثلاً «ادخلني إلى الألعاب» أو «ادخلني إلى التصاميم».`,
    };
  }

  // 4. App Specifications & Feature Explanations (Local Instant Knowledge Base)
  if (/(بصمه|دخول سريع|وجه|passkey|كلمه مرور)/.test(norm)) {
    return {
      reply:
        'ميزة الدخول بالبصمة: بعد تسجيل دخولك الأول يمكنك تفعيل بصمة الإصبع أو الوجه (Face ID) من النافذة الترحيبية أو من صفحة «حسابي». عند عودتك لاحقاً أو بعد تسجيل الخروج، ستدخل بلمسة بصمة واحدة دون إعادة كتابة كلمة المرور.',
      navigateTo: 'profile',
      navigateLabel: 'الانتقال إلى حسابي لإدارة البصمة',
    };
  }

  if (/(عرض تقديمي|عروض|شرائح|بوربوينت|اوامر|تصاميم)/.test(norm)) {
    return {
      reply:
        'مصمم العروض التقديمية يعمل الآن محلياً وفورياً بدون أي خادم خارجي: اختر «عرض تقديمي» في قسم التصاميم واكتب العنوان وعدد الشرائح (حتى 20 شريحة) مع نقاطك الاختيارية ليُنشأ فوراً، ثم استخدم شريط الأوامر لكتابة أي تعديل مثل: «ضيف لي كذا وكذا للشريحة» أو «أضف شريحة عن...» أو «غيّر الخلفية إلى أزرق»، وبعدها صدّر العرض كملف PDF أو Word.',
      navigateTo: 'studio',
      navigateLabel: 'فتح استوديو التصاميم',
    };
  }

  if (/(ستريك|سناب|كاميرا)/.test(norm)) {
    return {
      reply:
        'يعمل نظام الستريك داخل الدردشة: افتح أي محادثة واضغط زر «ستريك» البرتقالي لالتقاط صورة يومية وإرسالها (+1 ستريك)، ومع استمرار التبادل اليومي يرتفع عداد الأيام المتتالية ونقاط السناب في حسابك.',
      navigateTo: 'chats',
      navigateLabel: 'فتح الدردشة',
    };
  }

  if (/(شطرنج|العاب|1v1)/.test(norm)) {
    return {
      reply:
        'ساحة الشطرنج في قسم «الألعاب» تتيح لك اللعب 1 ضد 1 أونلاين مع مكالمة صوتية مباشرة أو ضد الكمبيوتر، مع مسابقات أسبوعية للمراكز الثلاثة الأولى ولوحة صدارة.',
      navigateTo: 'games',
      navigateLabel: 'دخول الألعاب',
    };
  }

  if (/(نسخه احتياطيه|استعاده|حفظ الحساب)/.test(norm)) {
    return {
      reply:
        'من صفحة «حسابي» اضغط «تنزيل نسخة حسابي» لحفظ ملف بياناتك ومنشوراتك ومحادثاتك بأمان على جهازك، ويمكنك استعادتها لاحقاً في أي وقت.',
      navigateTo: 'profile',
      navigateLabel: 'الانتقال إلى حسابي',
    };
  }

  if (/(مقارنه|فرق|انستغرام|واتساب|سناب شات|كانفا)/.test(norm)) {
    return {
      reply:
        'يجمع تطبيق inwhatgrap في مكان واحد: منشورات وريلز وقصص مثل إنستغرام + دردشة ومكالمات مجانية مثل واتساب + ستريك وكاميرا يومية مثل سناب شات + استوديو تصاميم وعروض تقديمية بالأوامر وتصدير PDF/Word مثل كانفا + شطرنج أونلاين وأخبار عُمان والابتكارات والتحديات.',
      navigateTo: 'grap-ai',
      navigateLabel: 'عرض جدول المقارنة',
    };
  }

  if (/(مواصفات|مميزات|اقسام|كيف استخدم|اشرح|معلومات|تطبيق)/.test(norm)) {
    return {
      reply:
        `${describeUserIdentity(me)}\n\nأهم مواصفات تطبيق inwhatgrap:\n` +
        '1) الرئيسية والريلز والقصص مع تكبير الوسائط.\n' +
        '2) الدردشة والقروبات والمكالمات المجانية وكاميرا الستريك.\n' +
        '3) استوديو التصاميم والعروض التقديمية الفوري بالأوامر حتى 20 شريحة (PDF/Word/فيديو).\n' +
        '4) الدخول السريع بالبصمة بدون إعادة كتابة كلمة المرور.\n' +
        '5) ساحة الشطرنج 1v1 مع الصوت، بوابة أخبار عُمان، الابتكارات العلمية، والتحديات.\n\n' +
        'اكتب لي اسم أي قسم مثل: «ادخلني إلى الألعاب» لأفتح لك الشاشة فوراً.',
    };
  }

  return {
    reply:
      `فهمت طلبك! ${describeUserIdentity(me)}\n` +
      'جرّب أمراً مباشراً مثل:\n' +
      '• «ادخلني إلى الألعاب» أو «ادخلني إلى التصاميم»\n' +
      '• «ادخلني إلى الدردشة» أو «ادخلني إلى أخبار عمان»\n' +
      '• «ما مواصفات التطبيق؟» أو «كيف يعمل الدخول بالبصمة؟»',
  };
}
