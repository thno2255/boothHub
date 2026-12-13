/**
 * Terms and privacy text, Arabic and English side by side so both stay in step.
 * An item is plain text, or [term, text] for a bolded lead-in.
 * Change UPDATED whenever the meaning of either document changes.
 */
import type { Lang } from '@/lib/i18n'

export type LegalItem = string | [string, string]
export type LegalSection = { title: string; paras?: string[]; items?: LegalItem[]; after?: string[] }
export type LegalDoc = { title: string; description: string; intro: string[]; sections: LegalSection[] }

export const UPDATED = '2026-12-13'

const termsAr: LegalDoc = {
  title: 'الشروط والأحكام',
  description: 'الشروط التي تنظّم استخدام منصة بوث هب لنشر المعارض وحجز البوثات.',
  intro: [
    'تنظّم هذه الشروط استخدامك لمنصة «بوث هب» على الموقع boothhub-sa.com. بإنشاء حساب أو باستخدام المنصة فأنت توافق على هذه الشروط وعلى سياسة الخصوصية. إذا لم توافق عليها، فلا تستخدم المنصة.',
  ],
  sections: [
    {
      title: 'التعريفات',
      items: [
        ['المنصة', 'موقع بوث هب وخدماته.'],
        ['الإدارة', 'فريق تشغيل بوث هب.'],
        ['المنظِّم', 'جهة مسجّلة في المنصة تنشر معارض وتدير بوثاتها.'],
        ['العارض', 'شخص أو منشأة يتصفّح المعارض ويطلب حجز بوث.'],
        ['البوث', 'مساحة عرض داخل قاعة المعرض كما تظهر في مخطط القاعة.'],
        ['طلب الحجز', 'طلب يرسله العارض لحجز بوث محدد، ولا يصبح حجزاً مؤكداً إلا بعد قبوله.'],
      ],
    },
    {
      title: 'دور المنصة',
      paras: [
        'بوث هب منصة رقمية وسيطة: تعرض المعارض ومخططات قاعاتها، وتستقبل طلبات الحجز، وتُبلغ الأطراف بقراراتها داخل المنصة وبالبريد الإلكتروني.',
        'المنصة ليست منظِّماً للمعارض ولا مؤجِّراً للمساحات. الاتفاق على البوث يكون بين العارض والمنظِّم، والمنظِّم مسؤول عن إقامة المعرض وتجهيزه وعن صحة ما ينشره عنه.',
        'إذا اختار المنظِّم أن «تدير بوث هب الحجوزات»، تتولى الإدارة استقبال طلبات ذلك المعرض والبتّ فيها نيابةً عنه، ويبقى المنظِّم مسؤولاً عن إقامة المعرض.',
      ],
    },
    {
      title: 'الحساب',
      items: [
        'يجب أن يكون عمرك 18 سنة أو أكثر، أو أن تمثّل منشأة نظامية ومخوّلاً بالتصرّف عنها.',
        'قدّم بيانات صحيحة وحدّثها عند تغيّرها. يمكنك تعديل اسمك ورقم جوالك من صفحة «حسابي».',
        'أنت مسؤول عن سرية كلمة المرور ورمز الدخول المرسَل إلى بريدك، وعن كل ما يتم من حسابك. أبلغنا فوراً إذا اشتبهت في استخدام حسابك دون إذنك.',
        'لا يجوز انتحال شخصية أو صفة جهة أخرى، ولا إنشاء حسابات للتحايل على إيقاف سابق.',
      ],
    },
    {
      title: 'اعتماد المنظِّمين والمعارض',
      items: [
        'تراجع الإدارة الجهة المنظِّمة عند تسجيلها، ولا تستطيع الجهة نشر أي معرض قبل اعتمادها.',
        'يُرفق مع كل معرض: السجل التجاري ورقمه، وترخيص الفعالية ورقمه وتاريخ انتهائه، وإثبات حجز الموقع، والتصريح البلدي.',
        'لا يظهر المعرض للعارضين حتى تعتمد الإدارة وثائقه. وإذا رُفض، يصلك السبب لتعدّل الوثائق وتعيد إرسالها.',
        'تعديل الوثائق أو التواريخ الجوهرية بعد الاعتماد يعيد المعرض إلى المراجعة.',
        'مراجعة الإدارة تحقّق من الوثائق المرفقة فقط، ولا تعني ضماناً لإقامة المعرض أو لصحة كل تفاصيله.',
      ],
    },
    {
      title: 'طلبات الحجز',
      items: [
        'يختار العارض بوثاً متاحاً من مخطط القاعة أو من قائمة البوثات، ويرفق وثيقة نشاطه: سجل تجاري، أو وثيقة عمل حر، أو شهادة أسر منتجة، وشهادة ضريبية إن وُجدت.',
        'الطلب ليس حجزاً مؤكداً. يقبله المنظِّم أو يرفضه، أو الإدارة في المعارض التي تديرها بوث هب، ويصلك القرار في لوحتك وعلى بريدك، مع السبب عند الرفض.',
        'لا يُقبل أكثر من طلب نشط واحد على البوث نفسه، ولا يجوز للمنظِّم حجز بوث في معرض يديره.',
        'يطّلع المنظِّم على بيانات طلبك ووثيقتك لغرض مراجعة الطلب والتنسيق معك فقط.',
      ],
    },
    {
      title: 'الأسعار والدفع',
      items: [
        'يحدد المنظِّم سعر كل بوث، ويظهر السعر بالريال السعودي قبل إرسال الطلب.',
        'لا تستقبل المنصة أي مدفوعات حالياً. يتم الدفع والتسوية مباشرةً بين العارض والمنظِّم، أو مع بوث هب في المعارض التي تديرها، وفق ما يتفق عليه الطرفان.',
        'خدمة «بوث هب تدير الحجوزات» خدمة اختيارية للمنظِّم برسوم إضافية يُتفق عليها معه قبل تفعيلها.',
      ],
    },
    {
      title: 'الإلغاء والاسترداد',
      items: [
        'يستطيع العارض إلغاء طلبه أو حجزه من لوحته، فيصبح البوث متاحاً لغيره.',
        'إذا حذف المنظِّم معرضاً، تُلغى طلباته وحجوزاته ويُبلَّغ العارضون بذلك.',
        'استرداد المبالغ المدفوعة يخضع لشروط المنظِّم المعلنة أو المتفق عليها كتابةً، فاطّلع عليها قبل الدفع. وإذا أُلغي المعرض من جهة المنظِّم، فعليه ردّ ما دفعه العارض كاملاً.',
        'المنصة لا تحتفظ بأموال الحجوزات، ولا تتحمّل مسؤولية ردّ مبالغ لم تستلمها.',
      ],
    },
    {
      title: 'المساعد الذكي',
      paras: [
        'يقدّم المساعد الذكي اقتراحات استرشادية مبنية على بيانات المعارض المنشورة ونموذج ذكاء اصطناعي، وقد تكون غير دقيقة. تحقّق بنفسك من ملاءمة المعرض والبوث لنشاطك قبل الحجز.',
      ],
    },
    {
      title: 'المحتوى والملكية الفكرية',
      items: [
        'المنظِّم مسؤول عن المحتوى الذي ينشره (الوصف والصور والمخطط)، ويُقرّ بأن له حق استخدامه، ويمنح المنصة إذناً بعرضه لغرض تشغيل الخدمة.',
        'اسم بوث هب وشعارها وتصميم المنصة مملوكة لبوث هب، ولا يجوز نسخها أو إعادة نشرها دون إذن كتابي.',
      ],
    },
    {
      title: 'الاستخدام الممنوع',
      items: [
        'أي استخدام يخالف أنظمة المملكة العربية السعودية.',
        'نشر معرض وهمي أو وثائق مزوّرة أو معلومات مضللة.',
        'محاولة الوصول إلى بيانات أو حسابات غير مصرّح لك بها، أو تعطيل المنصة.',
        'جمع بيانات المستخدمين أو المعارض آلياً دون إذن.',
      ],
    },
    {
      title: 'الإيقاف والإخفاء',
      paras: [
        'للإدارة إيقاف حساب أو جهة منظِّمة، أو إخفاء معرض، عند مخالفة هذه الشروط أو عند وجود وثائق غير صحيحة. يصل صاحب الحساب أو المعرض بريد بالسبب، ويستطيع الاستفسار من صفحة «تواصل معنا».',
      ],
    },
    {
      title: 'حدود المسؤولية',
      paras: [
        'نبذل عناية معقولة لتعمل المنصة بشكل سليم، لكننا لا نضمن عملها دون انقطاع أو أخطاء.',
        'في حدود ما يسمح به النظام، لا تتحمّل المنصة مسؤولية إقامة المعرض أو جودته، ولا الخلافات المالية أو التعاقدية بين العارض والمنظِّم.',
      ],
    },
    {
      title: 'حذف الحساب',
      paras: [
        'يمكنك طلب حذف حسابك من صفحة «حسابي». نراجع الطلب ونرد عليك خلال يومي عمل، وقد نحتفظ ببعض السجلات المدة الموضحة في سياسة الخصوصية.',
      ],
    },
    {
      title: 'النظام المطبّق والتعديلات',
      paras: [
        'تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص محاكمها بالنظر في أي نزاع ينشأ عنها.',
        'قد نعدّل هذه الشروط. نُبلغك بالتعديلات الجوهرية بالبريد أو بإشعار في المنصة قبل سريانها، واستمرارك في الاستخدام بعد ذلك يعني موافقتك عليها.',
      ],
    },
    {
      title: 'التواصل',
      paras: ['لأي استفسار عن هذه الشروط، راسلنا من صفحة «تواصل معنا».'],
    },
  ],
}

const termsEn: LegalDoc = {
  title: 'Terms and Conditions',
  description: 'The terms for using Booth Hub to publish exhibitions and book booths.',
  intro: [
    'These terms govern your use of Booth Hub at boothhub-sa.com. By creating an account or using the platform, you agree to these terms and to our Privacy Policy. If you don’t agree, please don’t use the platform.',
  ],
  sections: [
    {
      title: 'Definitions',
      items: [
        ['Platform', 'the Booth Hub website and its services.'],
        ['Booth Hub team', 'the people who run the platform.'],
        ['Organizer', 'a registered organization that publishes exhibitions and manages their booths.'],
        ['Exhibitor', 'a person or business that browses exhibitions and requests booths.'],
        ['Booth', 'an exhibition space in the hall, as shown on the hall plan.'],
        ['Booking request', 'an exhibitor’s request for a specific booth. It becomes a confirmed booking only once accepted.'],
      ],
    },
    {
      title: 'What the platform does',
      paras: [
        'Booth Hub is an online marketplace. It shows exhibitions and their hall plans, takes booking requests, and tells everyone involved about decisions, in the platform and by email.',
        'The platform is not an exhibition organizer or a landlord. The booth agreement is between the exhibitor and the organizer, and the organizer is responsible for running and equipping the exhibition and for what they publish about it.',
        'If an organizer chooses “Booth Hub manages bookings”, the Booth Hub team receives and decides that exhibition’s requests on the organizer’s behalf. The organizer is still responsible for running the exhibition.',
      ],
    },
    {
      title: 'Your account',
      items: [
        'You must be 18 or older, or represent a registered business and be authorized to act for it.',
        'Give accurate details and keep them up to date. You can change your name and mobile number in “My account”.',
        'You are responsible for keeping your password and the sign-in codes sent to your email private, and for everything done from your account. Tell us right away if you think someone else used it.',
        'Don’t impersonate another person or organization, and don’t open new accounts to get around a suspension.',
      ],
    },
    {
      title: 'Organizer and exhibition approval',
      items: [
        'The Booth Hub team reviews each organization when it signs up. An organization can’t publish exhibitions until it is approved.',
        'Each exhibition needs: the commercial registration and its number, the event license with its number and expiry date, proof of the venue booking, and the municipal permit.',
        'An exhibition is not visible to exhibitors until its documents are approved. If they are rejected, you get the reason so you can fix and resend them.',
        'Changing documents or key dates after approval sends the exhibition back for review.',
        'Our review checks the attached documents only. It is not a guarantee that the exhibition will take place or that every detail is correct.',
      ],
    },
    {
      title: 'Booking requests',
      items: [
        'Exhibitors pick an available booth from the hall plan or the booth list and attach a business document: a commercial registration, a freelance document, or a productive family certificate, plus a tax certificate if they have one.',
        'A request is not a confirmed booking. The organizer accepts or rejects it (or the Booth Hub team, for exhibitions it manages), and you get the decision in your dashboard and by email, with a reason if it is rejected.',
        'Only one active request is allowed per booth, and organizers can’t book booths in their own exhibitions.',
        'The organizer sees your request details and document only to review the request and coordinate with you.',
      ],
    },
    {
      title: 'Prices and payment',
      items: [
        'Organizers set each booth’s price, shown in Saudi riyals before you send a request.',
        'The platform does not take payments at the moment. Payment is settled directly between the exhibitor and the organizer, or with Booth Hub for exhibitions it manages, as they agree.',
        '“Booth Hub manages bookings” is an optional service for organizers, with extra fees agreed with them before it is turned on.',
      ],
    },
    {
      title: 'Cancellations and refunds',
      items: [
        'Exhibitors can cancel a request or booking from their dashboard, and the booth becomes available again.',
        'If an organizer deletes an exhibition, its requests and bookings are cancelled and the exhibitors are told.',
        'Refunds follow the organizer’s published terms or what was agreed in writing, so check them before you pay. If the organizer cancels the exhibition, they must refund the exhibitor in full.',
        'The platform does not hold booking money and is not responsible for refunding amounts it did not receive.',
      ],
    },
    {
      title: 'AI assistant',
      paras: [
        'The AI assistant gives suggestions based on published exhibition data and an AI model, and they may be wrong. Check that an exhibition and booth suit your business before you book.',
      ],
    },
    {
      title: 'Content and intellectual property',
      items: [
        'Organizers are responsible for the content they publish (descriptions, images and plans), confirm they have the right to use it, and allow the platform to show it to run the service.',
        'The Booth Hub name, logo and platform design belong to Booth Hub and may not be copied or republished without written permission.',
      ],
    },
    {
      title: 'Not allowed',
      items: [
        'Any use that breaks the laws of Saudi Arabia.',
        'Publishing a fake exhibition, forged documents or misleading information.',
        'Trying to access data or accounts you are not allowed to, or disrupting the platform.',
        'Scraping user or exhibition data without permission.',
      ],
    },
    {
      title: 'Suspension and hiding',
      paras: [
        'The Booth Hub team may suspend an account or organization, or hide an exhibition, when these terms are broken or documents are not valid. The owner gets an email with the reason and can ask about it from the contact page.',
      ],
    },
    {
      title: 'Limitation of liability',
      paras: [
        'We take reasonable care to keep the platform working, but we can’t promise it will always be available or free of errors.',
        'As far as the law allows, the platform is not responsible for whether an exhibition takes place or its quality, or for financial or contractual disputes between exhibitors and organizers.',
      ],
    },
    {
      title: 'Deleting your account',
      paras: [
        'You can ask to delete your account from “My account”. We review the request and reply within two working days. Some records may be kept for the period set out in the Privacy Policy.',
      ],
    },
    {
      title: 'Governing law and changes',
      paras: [
        'These terms are governed by the laws of Saudi Arabia, and its courts handle any dispute arising from them.',
        'We may change these terms. We will tell you about important changes by email or a notice in the platform before they apply, and using the platform after that means you accept them.',
      ],
    },
    {
      title: 'Contact',
      paras: ['For questions about these terms, write to us from the contact page.'],
    },
  ],
}

const privacyAr: LegalDoc = {
  title: 'سياسة الخصوصية',
  description: 'كيف تجمع منصة بوث هب بياناتك الشخصية وتستخدمها وتحميها، وما حقوقك فيها.',
  intro: [
    'توضّح هذه السياسة البيانات التي نجمعها في منصة «بوث هب»، ولماذا نجمعها، ومن يطّلع عليها، وأين تُحفظ، وما حقوقك فيها، وفق نظام حماية البيانات الشخصية في المملكة العربية السعودية ولوائحه.',
  ],
  sections: [
    {
      title: 'الجهة المسؤولة',
      paras: ['«بوث هب» هي الجهة المسؤولة عن معالجة البيانات الشخصية في هذه المنصة. للتواصل في أي شأن يخص بياناتك، استخدم صفحة «تواصل معنا».'],
    },
    {
      title: 'البيانات التي نجمعها',
      items: [
        ['الحساب', 'الاسم، والبريد الإلكتروني، ورقم الجوال، ونوع الحساب، واسم الجهة للمنظِّم. كلمة المرور تُحفظ مشفّرة ولا نستطيع رؤيتها.'],
        ['طلبات الحجز', 'اسم المنشأة واسم المسؤول ورقم التواصل والبوث المطلوب، والوثيقة المرفقة (سجل تجاري أو وثيقة عمل حر أو شهادة أسر منتجة، وشهادة ضريبية إن أُرفقت).'],
        ['وثائق المعارض', 'السجل التجاري ورقمه، وترخيص الفعالية ورقمه وتاريخ انتهائه، وإثبات حجز الموقع، والتصريح البلدي، وصورة الغلاف ومخطط القاعة.'],
        ['التواصل', 'رسائل «تواصل معنا» وطلبات حذف الحساب، والبريد المسجّل في النشرة البريدية إن اشتركت.'],
        ['المساعد الذكي', 'الأسئلة التي تكتبها للمساعد.'],
        ['بيانات تقنية', 'ملفات ارتباط ضرورية (موضحة أدناه)، وسجلات تشغيل لدى مزوّد الاستضافة مثل عنوان IP ونوع المتصفح ووقت الطلب.'],
      ],
    },
    {
      title: 'لماذا نستخدمها',
      items: [
        'إنشاء حسابك وتسجيل دخولك وحماية حسابك.',
        'عرض المعارض واستقبال طلبات الحجز ومتابعتها.',
        'مراجعة وثائق المنظِّمين والمعارض والعارضين للتأكد من نظاميتها.',
        'إرسال إشعارات الحجز والمراجعة داخل المنصة وبالبريد.',
        'الرد على رسائلك وطلباتك.',
        'إرسال النشرة البريدية لمن اشترك فيها فقط.',
        'حماية المنصة من الاستخدام الضار والالتزام بالأنظمة.',
      ],
      after: ['نعالج بياناتك بناءً على موافقتك عند التسجيل، ولأنها لازمة لتقديم الخدمة التي طلبتها، وللوفاء بالتزاماتنا النظامية.'],
    },
    {
      title: 'من يطّلع على بياناتك',
      items: [
        ['منظِّم المعرض', 'يرى بيانات طلبك ووثيقتك للمعرض الذي طلبت الحجز فيه فقط.'],
        ['إدارة بوث هب', 'تطّلع على الحسابات والوثائق والحجوزات لمراجعتها وتقديم الدعم.'],
        ['زوّار الموقع', 'يرون المعلومات العامة للمعرض فقط: العنوان والوصف والمدينة والتواريخ والمخطط والبوثات المتاحة. لا يرون الوثائق ولا بيانات العارضين.'],
        ['مزوّدو الخدمة', 'شركات تقنية نستعين بها لتشغيل المنصة، ولا تستخدم بياناتك لأغراضها الخاصة: Supabase (قاعدة البيانات والملفات وتسجيل الدخول)، وVercel (استضافة الموقع)، وResend (إرسال البريد)، وGoogle Gemini (المساعد الذكي، ويُرسل إليه نص سؤالك فقط).'],
      ],
      after: ['لا نبيع بياناتك الشخصية ولا نؤجّرها، ولا نشاركها لأغراض إعلانية. وقد نفصح عنها إذا طلبتها جهة رسمية مختصة وفق النظام.'],
    },
    {
      title: 'حفظ البيانات خارج المملكة',
      paras: [
        'تُحفظ قاعدة البيانات والملفات ويُستضاف الموقع على خوادم في مدينة مومباي (الهند)، ويُرسَل البريد عبر خوادم في الولايات المتحدة، وقد يعالج المساعد الذكي سؤالك خارج المملكة.',
        'ننقل البيانات إلى هذه الخوادم بالقدر اللازم لتشغيل الخدمة فقط، ومع مزوّدين يلتزمون بحماية البيانات تعاقدياً، وفق ما يتطلبه النظام ولائحة نقل البيانات الشخصية خارج المملكة.',
      ],
    },
    {
      title: 'ملفات الارتباط والتخزين في المتصفح',
      items: [
        ['جلسة الدخول', 'ملفات ضرورية تُبقيك مسجّلاً، ولا يعمل الدخول بدونها.'],
        ['اللغة', 'ملف bh_lang يحفظ اختيارك بين العربية والإنجليزية.'],
        ['الوضع الداكن', 'يُحفظ اختيارك في متصفحك (bh_theme) ولا يُرسَل إلينا.'],
      ],
      after: ['لا نستخدم ملفات ارتباط إعلانية أو أدوات تتبّع من أطراف أخرى.'],
    },
    {
      title: 'كيف نحمي بياناتك',
      items: [
        'الاتصال بالموقع مشفّر (HTTPS).',
        'كلمات المرور مشفّرة، ورمز الدخول المرسَل إلى بريدك صالح لمدة قصيرة.',
        'الوثائق محفوظة في مخزن خاص، ولا تُفتح إلا لصاحبها والمنظِّم المعني والإدارة، عبر روابط مؤقتة.',
        'صلاحيات على مستوى قاعدة البيانات تمنع أي مستخدم من رؤية بيانات غيره.',
      ],
    },
    {
      title: 'مدة الاحتفاظ',
      items: [
        'نحتفظ ببياناتك ما دام حسابك قائماً.',
        'بعد حذف الحساب نحذف بياناته خلال 30 يوماً، إلا سجلات الحجوزات والوثائق المرتبطة بها فنحتفظ بها سنة واحدة لحفظ الحقوق وحلّ أي خلاف، ثم نحذفها.',
        'رسائل التواصل نحذفها بعد سنة من إغلاقها.',
      ],
    },
    {
      title: 'حقوقك',
      items: [
        'أن تعرف كيف ولماذا نعالج بياناتك (وهذا ما توضحه هذه السياسة).',
        'أن تطلب نسخة من بياناتك.',
        'أن تصحّح بياناتك، ويمكنك تعديل اسمك ورقم جوالك من صفحة «حسابي».',
        'أن تطلب حذف حسابك وبياناتك من صفحة «حسابي».',
        'أن تسحب موافقتك، مثل طلب إلغاء اشتراكك في النشرة البريدية.',
        'أن تقدّم شكوى إلى الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا) إذا رأيت أن بياناتك عولجت بالمخالفة للنظام.',
      ],
      after: ['لممارسة أي من هذه الحقوق راسلنا من صفحة «تواصل معنا». نرد خلال 30 يوماً كحد أقصى، وقد نطلب ما يثبت هويتك قبل التنفيذ.'],
    },
    {
      title: 'الأطفال',
      paras: ['المنصة موجّهة للأفراد البالغين والمنشآت، ولا نجمع عن قصد بيانات من هم دون 18 سنة.'],
    },
    {
      title: 'تحديث هذه السياسة',
      paras: ['قد نحدّث هذه السياسة. نُبلغك بالتغييرات الجوهرية بالبريد أو بإشعار في المنصة، ويظهر تاريخ آخر تحديث أعلى الصفحة.'],
    },
    {
      title: 'التواصل',
      paras: ['لأي سؤال عن بياناتك أو هذه السياسة، راسلنا من صفحة «تواصل معنا».'],
    },
  ],
}

const privacyEn: LegalDoc = {
  title: 'Privacy Policy',
  description: 'How Booth Hub collects, uses and protects your personal data, and your rights over it.',
  intro: [
    'This policy explains what data Booth Hub collects, why, who can see it, where it is stored, and your rights over it, under Saudi Arabia’s Personal Data Protection Law and its regulations.',
  ],
  sections: [
    {
      title: 'Who is responsible',
      paras: ['Booth Hub is responsible for processing personal data on this platform. For anything about your data, use the contact page.'],
    },
    {
      title: 'Data we collect',
      items: [
        ['Account', 'your name, email, mobile number and account type, and the organization name for organizers. Passwords are stored encrypted and we can’t see them.'],
        ['Booking requests', 'business name, contact person, contact number and the booth requested, plus the attached document (commercial registration, freelance document or productive family certificate, and a tax certificate if attached).'],
        ['Exhibition documents', 'the commercial registration and number, the event license with its number and expiry date, venue booking proof, the municipal permit, and the cover image and hall plan.'],
        ['Contact', 'contact-form messages and account-deletion requests, and your email if you subscribe to the newsletter.'],
        ['AI assistant', 'the questions you type to the assistant.'],
        ['Technical data', 'essential cookies (listed below), and server logs at our hosting provider such as IP address, browser type and request time.'],
      ],
    },
    {
      title: 'Why we use it',
      items: [
        'To create your account, sign you in and keep it secure.',
        'To show exhibitions and handle booking requests.',
        'To review organizer, exhibition and exhibitor documents.',
        'To send booking and review notifications in the platform and by email.',
        'To answer your messages and requests.',
        'To send the newsletter, only to people who subscribed.',
        'To protect the platform from misuse and meet legal requirements.',
      ],
      after: ['We process your data based on the consent you give when you sign up, because it is needed to provide the service you asked for, and to meet our legal obligations.'],
    },
    {
      title: 'Who can see your data',
      items: [
        ['The exhibition’s organizer', 'sees your request details and document, only for the exhibition you requested.'],
        ['The Booth Hub team', 'sees accounts, documents and bookings to review them and give support.'],
        ['Website visitors', 'see only an exhibition’s public details: title, description, city, dates, hall plan and available booths. They never see documents or exhibitor details.'],
        ['Service providers', 'tech companies that help us run the platform and don’t use your data for their own purposes: Supabase (database, files and sign-in), Vercel (website hosting), Resend (email delivery) and Google Gemini (AI assistant, which receives only the text of your question).'],
      ],
      after: ['We don’t sell or rent your personal data or share it for advertising. We may disclose it when a competent authority requests it under the law.'],
    },
    {
      title: 'Storage outside Saudi Arabia',
      paras: [
        'The database and files are stored, and the website is hosted, on servers in Mumbai (India). Emails are sent through servers in the United States, and the AI assistant may process your question outside the Kingdom.',
        'We transfer data to these servers only as far as needed to run the service, with providers bound by data-protection commitments, as required by the law and the regulation on transferring personal data outside the Kingdom.',
      ],
    },
    {
      title: 'Cookies and browser storage',
      items: [
        ['Sign-in session', 'essential cookies that keep you signed in. Sign-in doesn’t work without them.'],
        ['Language', 'the bh_lang cookie remembers whether you chose Arabic or English.'],
        ['Dark mode', 'your choice is saved in your browser (bh_theme) and never sent to us.'],
      ],
      after: ['We don’t use advertising cookies or third-party tracking tools.'],
    },
    {
      title: 'How we protect your data',
      items: [
        'Connections to the site are encrypted (HTTPS).',
        'Passwords are encrypted, and sign-in codes sent to your email expire quickly.',
        'Documents are kept in private storage and open only for their owner, the organizer concerned and the Booth Hub team, through short-lived links.',
        'Database-level permissions stop users from seeing each other’s data.',
      ],
    },
    {
      title: 'How long we keep it',
      items: [
        'We keep your data while your account exists.',
        'After an account is deleted, we delete its data within 30 days, except booking records and their documents, which we keep for one year to protect everyone’s rights and settle any dispute, then delete.',
        'Contact messages are deleted one year after they are closed.',
      ],
    },
    {
      title: 'Your rights',
      items: [
        'To know how and why we process your data (which this policy explains).',
        'To ask for a copy of your data.',
        'To correct your data. You can change your name and mobile number in “My account”.',
        'To ask us to delete your account and data, from “My account”.',
        'To withdraw your consent, for example by asking us to remove you from the newsletter.',
        'To complain to the Saudi Data & AI Authority (SDAIA) if you believe your data was processed against the law.',
      ],
      after: ['To use any of these rights, write to us from the contact page. We reply within 30 days at most and may ask you to confirm your identity first.'],
    },
    {
      title: 'Children',
      paras: ['The platform is meant for adults and businesses. We don’t knowingly collect data from anyone under 18.'],
    },
    {
      title: 'Changes to this policy',
      paras: ['We may update this policy. We will tell you about important changes by email or a notice in the platform, and the date of the last update is shown at the top of the page.'],
    },
    {
      title: 'Contact',
      paras: ['For any question about your data or this policy, write to us from the contact page.'],
    },
  ],
}

export function legalDoc(kind: 'terms' | 'privacy', lang: Lang): LegalDoc {
  if (kind === 'terms') return lang === 'en' ? termsEn : termsAr
  return lang === 'en' ? privacyEn : privacyAr
}
