/* ==========================================================================
   دورهمی — داده‌های نمونه قابل حذف و بازنشانی
   هشدار: تمام داده‌های این فایل صرفاً نمایشی و آزمایشی هستند و بیانگر رویداد
   یا مکان واقعی نیستند.
   ========================================================================== */

window.DOREHAMI_DATA = (function () {
  const CATEGORIES = [
    { id: "books", label: "کتاب و مطالعه", icon: "📚", tone: "green" },
    { id: "conversation", label: "گفت‌وگو و آشنایی", icon: "💬", tone: "amber" },
    { id: "art", label: "هنر، سینما و موسیقی", icon: "🎨", tone: "plum" },
    { id: "games", label: "بازی و سرگرمی", icon: "🎲", tone: "blue" },
    { id: "language", label: "یادگیری زبان", icon: "🗣️", tone: "green" },
    { id: "career", label: "کار، مهارت و سواد مالی", icon: "💼", tone: "blue" },
    { id: "nature", label: "طبیعت و پیاده‌روی شهری", icon: "🌿", tone: "green" },
    { id: "family", label: "رویداد خانوادگی", icon: "👨‍👩‍👧", tone: "amber" },
    {
      id: "quiet",
      label: "فضای آرام و همراهی بی‌فشار",
      icon: "☕",
      tone: "sand",
      disclaimer:
        "این دسته صرفاً برای حضور آرام، مطالعه مشترک یا گفت‌وگوی بدون فشار است و جایگزین خدمات تخصصی مشاوره یا سلامت روان نیست."
    }
  ];

  const CITIES = ["تهران", "قم", "اصفهان", "شیراز", "مشهد", "رشت", "تبریز"];
  const LANGUAGES = ["فارسی", "انگلیسی", "دوزبانه (فارسی/انگلیسی)", "سایر"];

  const STATUS_LABELS = {
    draft: "پیش‌نویس",
    published: "منتشرشده",
    pending_venue: "در انتظار تأیید مکان",
    full: "تکمیل ظرفیت",
    cancelled: "لغوشده",
    completed: "برگزارشده"
  };

  const SAMPLE_USER = {
    id: "user-demo-1",
    displayName: "سارا (کاربر آزمایشی)",
    city: "تهران",
    preferredLanguage: "فارسی",
    ageBand: "۲۵ تا ۳۴ سال",
    roles: ["participant", "organizer", "venue_owner"],
    interests: ["books", "quiet", "language"],
    accessibilityNote: "ترجیح فضاهای کم‌صدا و دسترسی مناسب"
  };

  const SAMPLE_VENUES = [
    {
      id: "venue-1",
      name: "کافه‌کتاب سرو (نمونه)",
      type: "کافه‌کتاب",
      city: "تهران",
      area: "محدوده بلوار کشاورز",
      description:
        "فضایی دنج با میزهای چوبی و بخش مجزای نیمه‌آرام، مناسب نشست‌های کتاب‌خوانی، تمرین زبان و گفت‌وگوهای کوچک.",
      capacity: 18,
      availableHours: "شنبه تا چهارشنبه، ساعت ۱۵ تا ۲۱",
      amenities: ["اینترنت وای‌فای", "فضای آرام", "پذیرایی", "دسترسی هم‌کف برای ویلچر"],
      restrictions: "حداقل سفارش یک نوشیدنی برای هر نفر؛ محدودیت صدای بلند؛ لغو حداقل ۲۴ ساعت قبل.",
      pricingModel: "بدون اجاره ثابت؛ مبتنی بر حداقل سفارش (حدود ۱۲۰٬۰۰۰ تومان برای هر نفر)",
      verificationBadge: "ایمیل و مالکیت صفحه در مرحله آزمایشی تأیید نمایشی شده",
      ownerName: "مجموعه سرو (نمونه)",
      ownerId: "user-demo-1",
      isSample: true
    },
    {
      id: "venue-2",
      name: "نگارخانه و کارگاه کوچک نارنج (نمونه)",
      type: "فضای فرهنگی و کارگاهی",
      city: "قم",
      area: "محدودهٔ نمونه در قم",
      description:
        "سالن روشن با نور طبیعی، مناسب کارگاه‌های هنری، نمایش فیلم کوتاه و دورهمی‌های خلاقانه.",
      capacity: 25,
      availableHours: "پنج‌شنبه و جمعه، ساعت ۱۰ تا ۲۰",
      amenities: ["نمایشگر/ویدئو پروژکتور", "تخته وایت‌برد", "اینترنت وای‌فای", "میکروفن رومیزی"],
      restrictions: "ورود حیوانات خانگی مجاز نیست؛ تحویل فضا با نظم اولیه.",
      pricingModel: "اجاره ساعتی توافقی (تخمین نمایشی: ساعتی ۴۵۰٬۰۰۰ تومان)",
      verificationBadge: "پروفایل تکمیل‌شده (تأیید حضوری انجام نشده)",
      ownerName: "خانه فرهنگ نارنج (نمونه)",
      ownerId: "venue-owner-2",
      isSample: true
    },
    {
      id: "venue-3",
      name: "اتاق مطالعه و گفت‌وگوی بید (نمونه)",
      type: "فضای کار و مطالعه اشتراکی",
      city: "قم",
      area: "محدودهٔ نمونه در قم",
      description:
        "اتاق جلسه ۱۵ نفره برای کارگاه‌های مهارتی، شبکه‌سازی شغلی و باشگاه‌های مطالعه آرام.",
      capacity: 15,
      availableHours: "همه‌روزه، ساعت ۹ تا ۱۹",
      amenities: ["اینترنت وای‌فای", "نمایشگر/ویدئو پروژکتور", "فضای آرام", "تخته وایت‌برد"],
      restrictions: "نیاز به هماهنگی قبلی ۴۸ ساعته؛ رعایت سکوت در راهروهای مشترک.",
      pricingModel: "توافقی یا مشارکتی بر اساس نوع رویداد",
      verificationBadge: "پروفایل در انتظار راستی‌آزمایی",
      ownerName: "تیم فضای بید (نمونه)",
      ownerId: "venue-owner-3",
      isSample: true
    }
  ];

  const SAMPLE_EVENTS = [
    {
      id: "evt-1",
      title: "دورهمی کتاب‌خوانی: مرور داستان‌های کوتاه معاصر (نمونه)",
      summary: "گفت‌وگوی صمیمی و ساختارمند درباره دو داستان کوتاه؛ مناسب افراد تازه‌وارد و علاقه‌مند به مطالعه.",
      description:
        "در این نشست ۹۰ دقیقه‌ای ابتدا آشنایی کوتاه داریم، سپس درباره دو داستان کوتاه از پیش اعلام‌شده گفت‌وگو می‌کنیم. خواندن کامل متن‌ها الزامی نیست و می‌توانید صرفاً شنونده باشید.",
      categoryId: "books",
      language: "فارسی",
      startIso: "2026-12-12T13:30:00Z", // 1405/09/21 — 17:00 به وقت تهران
      jalaliDate: "۱۴۰۵/۰۹/۲۱",
      startTime: "۱۷:۰۰",
      durationMinutes: 90,
      timezone: "Asia/Tehran",
      city: "تهران",
      area: "محدوده بلوار کشاورز",
      venueId: "venue-1",
      venueName: "کافه‌کتاب سرو (نمونه)",
      status: "published",
      capacity: 12,
      registeredCount: 7,
      agePolicy: "۱۸ سال به بالا",
      ageReason: "رویداد در محیط کافه و ویژه بزرگسالان طراحی شده است.",
      isFamilyFriendly: false,
      priceType: "venue_order",
      priceToman: 0,
      priceDetails: "شرکت در رویداد رایگان است؛ سفارش از منوی کافه بر عهده هر شرکت‌کننده (حداقل حدود ۱۲۰٬۰۰۰ تومان).",
      schedule: "۱۷:۰۰ آشنایی کوتاه • ۱۷:۲۰ گفت‌وگو درباره داستان اول • ۱۸:۰۰ استراحت و سفارش • ۱۸:۱۵ جمع‌بندی",
      rules: "احترام به نوبت صحبت، پرهیز از قضاوت شخصی، عدم ضبط صدا یا عکس‌برداری بدون اجازه افراد.",
      cancellationPolicy: "در صورت انصراف، حداقل ۶ ساعت قبل از طریق «پنل من» لغو کنید تا ظرفیت آزاد شود.",
      registrationDeadline: "۱۴۰۵/۰۹/۲۱ ساعت ۱۲:۰۰",
      hostName: "مریم کاظمی (میزبان نمونه)",
      hostId: "host-2",
      hostBadge: "میزبان با ۲ رویداد آزمایشی",
      promoted: false,
      isSample: true
    },
    {
      id: "evt-2",
      title: "ساعت مطالعه آرام و همراهی بی‌فشار (نمونه)",
      summary: "۴۵ دقیقه مطالعه یا نوشتن در سکوت کنار دیگران، سپس ۱۵ دقیقه گفت‌وگوی کاملاً اختیاری.",
      description:
        "اگر ترجیح می‌دهید در جمعی آرام بدون اجبار به معاشرت حضور داشته باشید، کتاب یا دفترچه خود را بیاورید. هیچ‌کس مجبور به معرفی طولانی یا صحبت کردن نیست.",
      categoryId: "quiet",
      language: "فارسی",
      startIso: "2026-12-14T14:00:00Z",
      jalaliDate: "۱۴۰۵/۰۹/۲۳",
      startTime: "۱۷:۳۰",
      durationMinutes: 75,
      timezone: "Asia/Tehran",
      city: "تهران",
      area: "محدوده بلوار کشاورز",
      venueId: "venue-1",
      venueName: "کافه‌کتاب سرو (نمونه)",
      status: "published",
      capacity: 10,
      registeredCount: 6,
      agePolicy: "۱۸ سال به بالا",
      ageReason: "حفظ آرامش محیط و شفافیت قوانین حضور بزرگسالان.",
      isFamilyFriendly: false,
      priceType: "free",
      priceToman: 0,
      priceDetails: "کاملاً رایگان (سفارش در کافه اختیاری ولی توصیه‌شده برای حمایت از مکان).",
      schedule: "۱۷:۳۰ خوش‌آمد کوتاه • ۱۷:۴۰ مطالعه در سکوت • ۱۸:۲۵ گپ اختیاری و پایان",
      rules: "گوشی در حالت بی‌صدا، احترام به فضای شخصی دیگران. این نشست جایگزین مشاوره روان‌شناسی نیست.",
      cancellationPolicy: "لغو تا ۲ ساعت پیش از شروع آزاد است.",
      registrationDeadline: "۱۴۰۵/۰۹/۲۳ ساعت ۱۵:۰۰",
      hostName: "سارا (کاربر آزمایشی)",
      hostId: "user-demo-1",
      hostBadge: "برگزارکننده آزمایشی",
      promoted: true,
      promotedLabel: "آگهی معرفی‌شده (نمایشی)",
      isSample: true
    },
    {
      id: "evt-3",
      title: "باشگاه تمرین مکالمه انگلیسی — سطح متوسط (نمونه)",
      summary: "تمرین گفت‌وگوی روزمره به زبان انگلیسی در گروه‌های کوچک ۳ تا ۴ نفره با موضوع مشخص.",
      description:
        "هدف این نشست تمرین بدون استرس مکالمه است. برگه‌های موضوعات روزمره در ابتدای جلسه توزیع می‌شود و میزبان روند گفت‌وگو را تسهیل می‌کند.",
      categoryId: "language",
      language: "دوزبانه (فارسی/انگلیسی)",
      startIso: "2026-12-16T13:00:00Z",
      jalaliDate: "۱۴۰۵/۰۹/۲۵",
      startTime: "۱۶:۳۰",
      durationMinutes: 90,
      timezone: "Asia/Tehran",
      city: "قم",
      area: "محدودهٔ نمونه در قم",
      venueId: "venue-3",
      venueName: "اتاق مطالعه و گفت‌وگوی بید (نمونه)",
      status: "published",
      capacity: 12,
      registeredCount: 12,
      agePolicy: "۱۸ سال به بالا",
      ageReason: "تناسب سطح مکالمه و محیط کار اشتراکی.",
      isFamilyFriendly: false,
      priceType: "paid",
      priceToman: 180000,
      priceDetails: "۱۸۰٬۰۰۰ تومان شامل هزینه فضا، برگه‌های تمرین و چای. (در نمونه اولیه پرداخت واقعی انجام نمی‌شود.)",
      schedule: "۱۶:۳۰ گروه‌بندی • ۱۶:۴۵ دور اول مکالمه • ۱۷:۳۰ جابه‌جایی گروه‌ها • ۱۸:۰۰ پایان",
      rules: "عدم تمسخر لهجه یا خطای زبانی، رعایت زمان‌بندی.",
      cancellationPolicy: "شرایط بازپرداخت در نسخه اصلی پیش از پرداخت شفاف اعلام می‌شود.",
      registrationDeadline: "۱۴۰۵/۰۹/۲۴ ساعت ۲۲:۰۰",
      hostName: "امیرحسین رضایی (نمونه)",
      hostId: "host-3",
      hostBadge: "میزبان نمونه",
      promoted: false,
      isSample: true
    },
    {
      id: "evt-4",
      title: "کارگاه خانوادگی ساخت کاردستی و قصه‌گویی (نمونه)",
      summary: "رویداد خانوادگی ویژه کودکان و نوجوانان ۱۰ تا ۱۶ سال همراه با حضور الزامی والدین یا سرپرست.",
      description:
        "یک صبح جمعه خلاقانه برای خانواده‌ها؛ کودکان و نوجوانان در کنار سرپرست خود کاردستی کاغذی می‌سازند و در بخش پایانی قصه‌خوانی جمعی داریم.",
      categoryId: "family",
      language: "فارسی",
      startIso: "2026-12-18T07:00:00Z",
      jalaliDate: "۱۴۰۵/۰۹/۲۷",
      startTime: "۱۰:۳۰",
      durationMinutes: 120,
      timezone: "Asia/Tehran",
      city: "قم",
      area: "محدودهٔ نمونه در قم",
      venueId: "venue-2",
      venueName: "نگارخانه و کارگاه کوچک نارنج (نمونه)",
      status: "published",
      capacity: 20,
      registeredCount: 9,
      agePolicy: "۱۰ تا ۷۰ سال — حضور افراد زیر ۱۸ سال فقط با همراهی و ثبت‌نام سرپرست",
      ageReason: "قانون ایمنی نسخه اولیه: شرکت افراد زیر ۱۸ سال بدون همراهی سرپرست قانونی مجاز نیست.",
      isFamilyFriendly: true,
      priceType: "paid",
      priceToman: 250000,
      priceDetails: "۲۵۰٬۰۰۰ تومان به ازای هر خانواده (شامل لوازم کاردستی و پذیرایی ساده). پرداخت در نسخه نمونه غیرفعال است.",
      schedule: "۱۰:۳۰ آشنایی خانواده‌ها • ۱۱:۰۰ کارگاه ساخت • ۱۲:۰۰ قصه‌گویی و نمایش کارها",
      rules: "مسئولیت همراهی و مراقبت از افراد زیر ۱۸ سال در طول رویداد بر عهده سرپرست همراه است. عکاسی از چهره کودکان ممنوع است.",
      cancellationPolicy: "امکان لغو تا ۲۴ ساعت قبل از شروع.",
      registrationDeadline: "۱۴۰۵/۰۹/۲۶ ساعت ۲۰:۰۰",
      hostName: "نگارخانه نارنج (مکان‌دار و میزبان نمونه)",
      hostId: "venue-owner-2",
      hostBadge: "مکان‌دار میزبان (نمونه)",
      promoted: false,
      isSample: true
    },
    {
      id: "evt-5",
      title: "شب بازی‌های رومیزی استراتژیک — در جست‌وجوی کافه مناسب (نمونه)",
      summary: "برگزارکننده این رویداد هنوز مکان نهایی را انتخاب نکرده و منتظر پیشنهاد مکان‌داران تهران است.",
      description:
        "قصد داریم یک دورهمی ۱۴ نفره برای بازی‌های رومیزی سبک و متوسط برگزار کنیم. میز بزرگ و نور کافی مورد نیاز است.",
      categoryId: "games",
      language: "فارسی",
      startIso: "2026-12-20T14:30:00Z",
      jalaliDate: "۱۴۰۵/۰۹/۲۹",
      startTime: "۱۸:۰۰",
      durationMinutes: 150,
      timezone: "Asia/Tehran",
      city: "تهران",
      area: "محدوده مرکز یا غرب تهران (پیشنهادی)",
      venueId: null,
      venueName: "هنوز مکان پیدا نشده (در انتظار تأیید مکان)",
      status: "pending_venue",
      capacity: 14,
      registeredCount: 3,
      agePolicy: "۱۸ سال به بالا",
      ageReason: "ساعت پایان دیروقت و محیط کافه.",
      isFamilyFriendly: false,
      priceType: "venue_order",
      priceToman: 0,
      priceDetails: "هزینه نهایی پس از تایید مکان مشخص خواهد شد.",
      schedule: "۱۸:۰۰ آموزش قواعد بازی‌ها • ۱۸:۳۰ شروع بازی در سه میز • ۲۰:۳۰ جمع‌بندی",
      rules: "مراقبت از قطعات بازی، رعایت ادب در رقابت.",
      cancellationPolicy: "در صورت نهایی نشدن مکان تا ۴۸ ساعت قبل، رویداد لغو و اطلاع‌رسانی می‌شود.",
      registrationDeadline: "۱۴۰۵/۰۹/۲۸ ساعت ۱۸:۰۰",
      hostName: "کیانوش مرادی (نمونه)",
      hostId: "host-4",
      hostBadge: "برگزارکننده تازه‌کار (نمونه)",
      promoted: false,
      isSample: true
    }
  ];

  const SAMPLE_VENUE_REQUESTS = [
    {
      id: "vreq-1",
      eventId: "evt-5",
      eventTitle: "شب بازی‌های رومیزی استراتژیک — در جست‌وجوی کافه مناسب (نمونه)",
      organizerName: "کیانوش مرادی (نمونه)",
      targetVenueId: "venue-1",
      city: "تهران",
      requestedDate: "۱۴۰۵/۰۹/۲۹ ساعت ۱۸:۰۰",
      expectedGuests: 14,
      needs: "۳ میز بزرگ، نور کافی، امکان سفارش نوشیدنی و میان‌وعده",
      status: "pending", // pending | accepted | rejected
      venueNote: "",
      isSample: true
    }
  ];

  const SAMPLE_REGISTRATIONS = [
    {
      id: "reg-1",
      eventId: "evt-1",
      userId: "user-demo-1",
      displayName: "سارا (کاربر آزمایشی)",
      status: "requested", // requested | confirmed | cancelled
      createdAt: "۱۴۰۵/۰۹/۱۵"
    }
  ];

  const SAMPLE_GROUPS = [
    {
      id: "group-demo-1",
      name: "باشگاه خواندن داستان کوتاه (نمونه)",
      categoryId: "books",
      topic: "کتاب و مطالعه",
      city: "تهران",
      area: "محدودهٔ نمونه در تهران",
      description: "هر بار یک متن کوتاه می‌خوانیم و دربارهٔ آن گفت‌وگو می‌کنیم؛ پیش‌زمینهٔ تخصصی لازم نیست.",
      schedule: "نشست هفتگی؛ زمان دقیق در نمونه مشخص نشده است",
      maxMembers: 10,
      memberCount: 6,
      agePolicy: "۱۸ سال به بالا",
      status: "published",
      ownerId: "host-demo-2",
      isSample: true
    },
    {
      id: "group-demo-2",
      name: "تمرین مکالمهٔ انگلیسی (نمونه)",
      categoryId: "language",
      topic: "یادگیری زبان",
      city: "قم",
      area: "محدودهٔ نمونه در قم",
      description: "تمرین مکالمه در گروهی کوچک با موضوع‌های روزمره؛ اشتباه‌کردن بخشی از یادگیری است.",
      schedule: "برنامهٔ دقیق پس از هماهنگی اعلام می‌شود",
      maxMembers: 8,
      memberCount: 4,
      agePolicy: "۱۸ سال به بالا",
      status: "published",
      ownerId: "host-demo-4",
      isSample: true
    },
    {
      id: "group-demo-3",
      name: "بازی‌های رومیزی در جمع کوچک (نمونه)",
      categoryId: "games",
      topic: "بازی و سرگرمی",
      city: "تهران",
      area: "محدودهٔ نمونه در تهران",
      description: "چند بازی رومیزی سبک را امتحان می‌کنیم؛ قوانین و زمان‌بندی پیش از هر نشست هماهنگ می‌شود.",
      schedule: "نشست آخر هفته؛ زمان و مکان نهایی نمونه‌ای است",
      maxMembers: 8,
      memberCount: 5,
      agePolicy: "۱۸ سال به بالا",
      status: "published",
      ownerId: "host-demo-5",
      isSample: true
    }
  ];

  const SAMPLE_REPORTS = [
    {
      id: "rep-1",
      targetType: "event",
      targetId: "evt-5",
      targetTitle: "شب بازی‌های رومیزی استراتژیک (نمونه)",
      reason: "ابهام در هزینه یا شرایط حضور",
      details: "نمونه گزارش آزمایشی برای نمایش صف بررسی در پنل نظارت.",
      reporterName: "کاربر آزمایشی",
      status: "pending", // pending | reviewed | suspended | dismissed
      createdAt: "۱۴۰۵/۰۹/۱۴",
      isSample: true
    }
  ];

  return {
    CATEGORIES,
    CITIES,
    LANGUAGES,
    STATUS_LABELS,
    createInitialState: function () {
      return {
        user: JSON.parse(JSON.stringify(SAMPLE_USER)),
        venues: JSON.parse(JSON.stringify(SAMPLE_VENUES)),
        events: JSON.parse(JSON.stringify(SAMPLE_EVENTS)),
        venueRequests: JSON.parse(JSON.stringify(SAMPLE_VENUE_REQUESTS)),
        registrations: JSON.parse(JSON.stringify(SAMPLE_REGISTRATIONS)),
        reports: JSON.parse(JSON.stringify(SAMPLE_REPORTS)),
        groups: JSON.parse(JSON.stringify(SAMPLE_GROUPS)),
        groupRequests: [],
        auditLog: [
          {
            time: "۱۴۰۵/۰۹/۱۵",
            action: "بارگذاری داده‌های نمونه آزمایشی در محیط محلی"
          }
        ],
        preferences: {
          theme: "light",
          fontSize: "md",
          contrast: "normal",
          reducedMotion: false
        }
      };
    }
  };
})();
