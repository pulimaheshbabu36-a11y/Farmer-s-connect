const LANGUAGE_NAMES = {
  en: 'simple English',
  hi: 'Hindi (हिन्दी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
  gu: 'Gujarati (ગુજરાતી)',
  bn: 'Bengali (বাংলা)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  or: 'Odia (ଓଡ଼ିଆ)',
  as: 'Assamese (অসমীয়া)',
  ur: 'Urdu (اردو)',
};

const SUPPORTED_LANGUAGES = new Set(Object.keys(LANGUAGE_NAMES));

const INTENTS = [
  {
    id: 'register',
    keywords: [
      'register', 'create account', 'farmer account', 'new account', 'sign up', 'signup', 'join', 'account', 'create',
      'खाता', 'रजिस्टर', 'नया खाता', 'बनाएँ',
      'ఖాతా', 'రిజిస్టర్', 'కొత్త ఖాతా', 'తెరవాలి',
      'கணக்கு', 'உருவாக்குவது', 'பதிவு',
      'ಖಾತೆ', 'ತೆರೆಯುವುದು', 'ನೋಂದಣಿ',
      'അക്കൗണ്ട്', 'ഉണ്ടാക്കാം', 'രജിസ്റ്റർ',
      'खाते', 'नोंदणी', 'तयार',
      'ખાતું', 'બનાવવું', 'નોંધણી',
      'অ্যাকাউন্ট', 'খুলব', 'রেজিস্টার',
      'ਖਾਤਾ', 'ਬਣਾਈਏ', 'ਰਜਿਸਟਰ',
      'ଆକାଉଣ୍ଟ୍', 'ଖୋଲିବେ', 'ରେଜିଷ୍ଟର୍',
      'একাউণ্ট', 'খুলিম', 'ৰেজিষ্টাৰ',
      'اکاؤنٹ', 'بنائیں', 'رجسٹر',
    ],
    answers: {
      en: [
        'How to create your account in 4 easy steps:',
        '1. Choose **Farmer Section** (to buy inputs) or **Shop Owner Section** (if you own an agri shop).',
        '2. Tap the **Register** button on the right side of the sign-in box.',
        '3. Enter your **Name**, **10-digit Mobile Number** (or Email), **Password**, and select your **Location** (or tap Use GPS).',
        '4. Tap **Register Farmer Account**. Next time you can sign in with one tap!',
      ].join('\n'),
      hi: [
        'नया खाता बनाना बहुत आसान है (4 आसान चरण):',
        '1. **किसान विभाग** (खाद-दवाई खरीदने के लिए) या **दुकान मालिक विभाग** चुनें।',
        '2. दाईं तरफ **रजिस्टर** बटन दबाएँ।',
        '3. अपना **पूरा नाम**, **10 अंकों का मोबाइल नंबर**, **पासवर्ड** और अपना **गाँव/शहर** भरें।',
        '4. **किसान खाता बनाएँ** दबाएँ — आपका खाता तुरंत बन जाएगा!',
      ].join('\n'),
      te: [
        'కొత్త ఖాతా తెరవడం చాలా సులభం (4 దశలు):',
        '1. **రైతు విభాగం** లేదా **షాప్ యజమాని విభాగం** ఎంచుకోండి.',
        '2. కుడివైపు ఉన్న **రిజిస్టర్** బటన్ పై నొక్కండి.',
        '3. మీ **పేరు**, **10 అంకెల మొబైల్ నంబర్**, **పాస్‌వర్డ్**, మరియు **గ్రామం/పట్టణం** ఇవ్వండి.',
        '4. **రైతు ఖాతా నమోదు చేయండి** నొక్కండి!',
      ].join('\n'),
      ta: [
        'புதிய கணக்கு உருவாக்க 4 எளிய படிகள்:',
        '1. **விவசாயி பிரிவு** அல்லது **கடை உரிமையாளர் பிரிவு** என்பதைத் தேர்ந்தெடுக்கவும்.',
        '2. **பதிவு (Register)** பொத்தானை அழுத்தவும்.',
        '3. உங்கள் **பெயர்**, **10 இலக்க மொபைல் எண்**, **கடவுச்சொல்**, மற்றும் **இருப்பிடம்** ஆகியவற்றை உள்ளிடவும்.',
        '4. **விவசாயி கணக்கு பதிவு செய்** பொத்தானை அழுத்தவும்!',
      ].join('\n'),
      kn: [
        'ಹೊಸ ಖಾತೆ ತೆರೆಯಲು 4 ಸುಲಭ ಹಂತಗಳು:',
        '1. **ರೈತ ವಿಭಾಗ** ಅಥವಾ **ಅಂಗಡಿ ಮಾಲೀಕರ ವಿಭಾಗ** ಆಯ್ಕೆ ಮಾಡಿ.',
        '2. ಬಲಭಾಗದ **ನೋಂದಣಿ (Register)** ಬಟನ್ ಒತ್ತಿರಿ.',
        '3. ನಿಮ್ಮ **ಹೆಸರು**, **10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ**, **ಪಾಸ್‌వర్డ్** ಮತ್ತು **ಊರು/ಸ್ಥಳ** ನಮೂದಿಸಿ.',
        '4. **ರೈತ ಖಾತೆ ನೋಂದಾಯಿಸಿ** ಒತ್ತಿರಿ!',
      ].join('\n'),
      ml: [
        'പുതിയ അക്കൗണ്ട് തുടങ്ങാൻ 4 എളുപ്പ വഴികൾ:',
        '1. **കർഷക വിഭാഗം** അല്ലെങ്കിൽ **കടയുടമ വിഭാഗം** തിരഞ്ഞെടുക്കുക.',
        '2. **രജിസ്റ്റർ (Register)** ബട്ടൺ അമർത്തുക.',
        '3. നിങ്ങളുടെ **പേര്**, **10 അക്ക മൊബൈൽ നമ്പർ**, **പാസ്‌വേഡ്**, **സ്ഥലം** എന്നിവ നൽകുക.',
        '4. **കർഷക അക്കൗണ്ട് രജിസ്റ്റർ ചെയ്യുക** അമർത്തുക!',
      ].join('\n'),
      mr: [
        'नवीन खाते तयार करण्याचे 4 सोपे टप्पे:',
        '1. **शेतकरी विभाग** किंवा **दुकान मालक विभाग** निवडा.',
        '2. उजवीकडील **नोंदणी (Register)** बटण दाबा.',
        '3. तुमचे **नाव**, **10 अंकी मोबाईल नंबर**, **पासवर्ड** आणि **गाव/शहर** भरा.',
        '4. **शेतकरी खाते नोंदवा** दाबा!',
      ].join('\n'),
      gu: [
        'નવું ખાતું બનાવવાના 4 સરળ પગલાં:',
        '1. **ખેડૂત વિભાગ** અથવા **દુકાન માલિક વિભાગ** પસંદ કરો.',
        '2. જમણી બાજુનું **નોંધણી (Register)** બટન દબાવો.',
        '3. તમારું **નામ**, **10 અંકનો મોબાઇલ નંબર**, **પાસવર્ડ** અને **ગામ/શહેર** લખો.',
        '4. **ખેડૂત ખાતું નોંધાવો** દબાવો!',
      ].join('\n'),
      bn: [
        'নতুন অ্যাকাউন্ট খোলার ৪টি সহজ ধাপ:',
        '1. **কৃষক বিভাগ** অথবা **দোকান মালিক বিভাগ** বেছে নিন।',
        '2. ডানদিকের **রেজিস্টার (Register)** বোতামে চাপ দিন।',
        '3. আপনার **নাম**, **১০ সংখ্যার মোবাইল নম্বর**, **পাসওয়ার্ড** এবং **গ্রাম/শহর** দিন।',
        '4. **কৃষক অ্যাকাউন্ট তৈরি করুন** বোতামে চাপ দিন!',
      ].join('\n'),
      pa: [
        'ਨਵਾਂ ਖਾਤਾ ਬਣਾਉਣ ਦੇ 4 ਸੌਖੇ ਕਦਮ:',
        '1. **ਕਿਸਾਨ ਭਾਗ** ਜਾਂ **ਦੁਕਾਨ ਮਾਲਕ ਭਾਗ** ਚੁਣੋ।',
        '2. ਸੱਜੇ ਪਾਸੇ **ਰਜਿਸਟਰ (Register)** ਬਟਨ ਦਬਾਓ।',
        '3. ਆਪਣਾ **ਨਾਮ**, **10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ**, **ਪਾਸਵਰਡ** ਅਤੇ **ਪਿੰਡ/ਸ਼ਹਿਰ** ਭਰੋ।',
        '4. **ਕਿਸਾਨ ਖਾਤਾ ਬਣਾਓ** ਦਬਾਓ!',
      ].join('\n'),
      or: [
        'ନୂଆ ଆକାଉଣ୍ଟ୍ ଖୋଲିବାର ୪ଟି ସହଜ ପର୍ଯ୍ୟାୟ:',
        '1. **ଚାଷୀ ବିଭାଗ** କିମ୍ବା **ଦୋକାନ ମାଲିକ ବିଭାଗ** ବାଛନ୍ତୁ।',
        '2. ଡାହାଣ ପଟେ ଥିବା **ରେଜିଷ୍ଟର୍ (Register)** ବଟନ୍ ଦବାନ୍ତୁ।',
        '3. ଆପଣଙ୍କ **ନାମ**, **୧୦ ଅଙ୍କ ବିଶିଷ୍ଟ ମୋବାଇଲ୍ ନମ୍ବର**, **ପାସୱାର୍ଡ** ଏବଂ **ଗାଁ/ସହର** ଦିଅନ୍ତୁ।',
        '4. **ଚାଷୀ ଆକାଉଣ୍ଟ୍ ପଞ୍ଜିକରଣ କରନ୍ତୁ** ଦବାନ୍ତୁ!',
      ].join('\n'),
      as: [
        'নতুন একাউণ্ট খোলাৰ ৪টা সহজ খোজ:',
        '1. **কৃষক শাখা** বা **দোকান শাখা** বাছনি কৰক।',
        '2. সোঁফালে থকা **ৰেজিষ্টাৰ (Register)** বুটামত টিপক।',
        '3. আপোনাৰ **নাম**, **১০ টা সংখ্যাৰ মবাইল নম্বৰ**, **পাছৱৰ্ড** আৰু **গাঁও/চহৰ** লিখক।',
        '4. **কৃষক একাউণ্ট খোলক** বুটামত টিপক!',
      ].join('\n'),
      ur: [
        'نیا اکاؤنٹ بنانے کے 4 آسان مراحل:',
        '1. **کسان سیکشن** یا **دکاندار سیکشن** منتخب کریں۔',
        '2. دائیں طرف **رجسٹر (Register)** بٹن دبائیں۔',
        '3. اپنا **نام**، **10 ہندسوں کا موبائل نمبر**، **پاس ورڈ** اور **گاؤں/شہر** درج کریں۔',
        '4. **کسان اکاؤنٹ بنائیں** بٹن دبائیں!',
      ].join('\n'),
    },
    suggestions: ['login', 'gps_location', 'find_shops'],
  },
  {
    id: 'login',
    keywords: [
      'login', 'log in', 'sign in', 'signin', 'google',
      'लॉगिन', 'साइन इन', 'लागिन', 'సైన్ ఇన్', 'உள்நுழைவது', 'ಲಾಗಿನ್', 'ലോഗിൻ', 'लॉगिन', 'લોગિન', 'লগইন', 'ਲੌਗਇਨ', 'ଲଗ୍ଇନ୍', 'লগইন', 'لاگ ان',
    ],
    answers: {
      en: [
        'How to Sign In:',
        '1. Pick **Farmer Section** or **Shop Owner Section**.',
        '2. Choose **Mobile Phone** (enter your 10-digit number + password) OR **Email & Password**.',
        '3. Keep **"Remember this account for 30 days"** checked so you stay signed in.',
        '4. Tap **Sign In to Farmer Portal**.',
      ].join('\n'),
      hi: [
        'लॉगिन करने के आसान चरण:',
        '1. **किसान विभाग** या **दुकान मालिक विभाग** चुनें।',
        '2. **मोबाइल नंबर** चुनकर अपना 10 अंकों का नंबर और पासवर्ड डालें।',
        '3. **"30 दिनों तक याद रखें"** पर टिक रखें।',
        '4. **किसान पोर्टल में प्रवेश करें** दबाएँ।',
      ].join('\n'),
      te: [
        'లాగిన్ అవ్వడానికి సులభమైన దశలు:',
        '1. **రైతు విభాగం** లేదా **షాప్ యజమాని విభాగం** ఎంచుకోండి.',
        '2. **మొబైల్ ఫోన్** ఎంచుకుని మీ 10 అంకెల నంబర్ మరియు పాస్‌వర్డ్ ఇవ్వండి.',
        '3. **రైతు పోర్టల్‌లో ప్రవేశించండి** నొక్కండి.',
      ].join('\n'),
      ta: '1. **விவசாயி பிரிவு** தேர்ந்தெடுத்து, உங்கள் 10 இலக்க மொபைல் எண் மற்றும் கடவுச்சொல்லை உள்ளிட்டு **உள்நுழை** பொத்தானை அழுத்தவும்.',
      kn: '1. **ರೈತ ವಿಭಾಗ** ಆಯ್ಕೆ ಮಾಡಿ, ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ **ಲಾಗಿನ್** ಒತ್ತಿರಿ.',
      ml: '1. **കർഷക വിഭാഗം** തിരഞ്ഞെടുത്ത് നിങ്ങളുടെ 10 അക്ക മൊബൈൽ നമ്പറും പാസ്‌വേഡും നൽകി **സൈൻ ഇൻ** അമർത്തുക.',
      mr: '1. **शेतकरी विभाग** निवडून तुमचा 10 अंकी मोबाईल नंबर आणि पासवर्ड टाका व **लॉगिन** करा.',
      gu: '1. **ખેડૂત વિભાગ** પસંદ કરી તમારો 10 અંકનો મોબાઇલ નંબર અને પાસવર્ડ નાખી **સાઇન ઇન** દબાવો.',
      bn: '1. **কৃষক বিভাগ** বেছে নিয়ে আপনার ১০ সংখ্যার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে **লগইন** করুন।',
      pa: '1. **ਕਿਸਾਨ ਭਾਗ** ਚੁਣ ਕੇ ਆਪਣਾ 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ ਅਤੇ ਪਾਸਵਰਡ ਭਰ ਕੇ **ਸਾਈਨ ਇਨ** ਦਬਾਓ।',
      or: '1. **ଚାଷୀ ବିଭାଗ** ବାଛି ଆପଣଙ୍କ ୧୦ ଅଙ୍କ ମୋବାଇଲ୍ ନମ୍ବର ଓ ପାସୱାର୍ଡ ଦେଇ **ଲଗ୍ଇନ୍** କରନ୍ତୁ।',
      as: '1. **কৃষক শাখা** বাছনি কৰি আপোনাৰ ১০ টা সংখ্যাৰ মবাইল নম্বৰ আৰু পাছৱৰ্ড দি **লগইন** কৰক।',
      ur: '1. **کسان سیکشن** منتخب کریں، اپنا 10 ہندسوں کا موبائل نمبر اور پاس ورڈ ڈال کر **سائن ان** دبائیں۔',
    },
    suggestions: ['forgot_password', 'register', 'find_shops'],
  },
  {
    id: 'forgot_password',
    keywords: [
      'forgot', 'password', 'reset', 'recover',
      'पासवर्ड', 'भूल', 'పాస్‌వర్డ్', 'మర్చిపోయాను', 'கடவுச்சொல்', 'ಮರೆತಿದ್ದೇನೆ', 'പാസ്‌വേഡ്', 'विसरलो', 'ભૂલી', 'ভুলে', 'ਭੁੱਲ', 'ଭୁଲି', 'পাহৰি', 'بھول',
    ],
    answers: {
      en: [
        'If you forgot your password:',
        '1. On the Login screen, tap **"Forgot password?"** right above the password box.',
        '2. Enter your registered **Mobile Number** (or Email) + **Full Name** and set a **New Password**.',
        '3. Tap **Change Password** and sign in again.',
      ].join('\n'),
      hi: [
        'अगर आप पासवर्ड भूल गए हैं:',
        '1. लॉगिन बॉक्स में पासवर्ड के ऊपर **"पासवर्ड भूल गए?"** दबाएँ।',
        '2. अपना रजिस्टर्ड मोबाइल नंबर, पूरा नाम और नया पासवर्ड डालें।',
        '3. **पासवर्ड बदलें** दबाएँ और नए पासवर्ड से लॉगिन करें।',
      ].join('\n'),
      te: 'లాగిన్ బాక్స్‌లో **"పాస్‌వర్డ్ మర్చిపోయారా?"** నొక్కి మీ మొబైల్ నంబర్, పేరు మరియు కొత్త పాస్‌వర్డ్ ఇచ్చి **పాస్‌వర్డ్ మార్చండి** నొక్కండి.',
      ta: 'உள்நுழைவுப் பெட்டியில் **"கடவுச்சொல் மறந்ததா?"** என்பதைத் தட்டி உங்கள் மொபைல் எண் மற்றும் புதிய கடவுச்சொல்லை அமைக்கவும்.',
      kn: 'ಲಾಗಿನ್ ಬಾಕ್ಸ್‌ನಲ್ಲಿ **"ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದ್ದೀರಾ?"** ಒತ್ತಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ನೀಡಿ.',
      ml: 'ലോഗിൻ ബോക്സിൽ **"പാസ്‌വേഡ് മറന്നോ?"** അമർത്തി മൊബൈൽ നമ്പറും പുതിയ പാസ്‌വേഡും നൽകുക.',
      mr: 'लॉगिन बॉक्समध्ये **"पासवर्ड विसरलात?"** दाबून तुमचा मोबाईल नंबर आणि नवीन पासवर्ड सेट करा.',
      gu: 'લોગિન બોક્સમાં **"પાસવર્ડ ભૂલી ગયા?"** દબાવી મોબાઇલ નંબર અને નવો પાસવર્ડ સેટ કરો.',
      bn: 'লগইন বক্সে **"পাসওয়ার্ড ভুলে গেছেন?"** চাপ দিয়ে আপনার মোবাইল নম্বর ও নতুন পাসওয়ার্ড সেট করুন।',
      pa: 'ਲੌਗਇਨ ਬਾਕਸ ਵਿੱਚ **"ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?"** ਦਬਾ ਕੇ ਮੋਬਾਈਲ ਨੰਬਰ ਅਤੇ ਨਵਾਂ ਪਾਸਵਰਡ ਸੈੱਟ ਕਰੋ।',
      or: 'ଲଗ୍ଇନ୍ ବକ୍ସରେ **"ପାସୱାର୍ଡ ଭୁଲିଗଲେ କି?"** ଦବାଇ ମୋବାଇଲ୍ ନମ୍ବର ଓ ନୂଆ ପାସୱାର୍ଡ ଦିଅନ୍ତୁ।',
      as: 'লগইন বাকচত **"পাছৱৰ্ড পাহৰিছে নেকি?"** টিপি মবাইল নম্বৰ আৰু নতুন পাছৱৰ্ড দিয়ক।',
      ur: 'لاگ ان باکس میں **"پاس ورڈ بھول گئے؟"** دبا کر اپنا موبائل نمبر اور نیا پاس ورڈ سیٹ کریں۔',
    },
    suggestions: ['login', 'register'],
  },
  {
    id: 'gps_location',
    keywords: [
      'gps', 'location', 'area', 'village', 'town', 'distance', 'km',
      'लोकेशन', 'जीपीएस', 'गाँव', 'లొకేషన్', 'జిపిఎస్', 'இருப்பிடம்', 'ಸ್ಥಳ', 'ലൊക്കേഷൻ', 'लोकेशन', 'લોકેશન', 'লোকেশন', 'ਲੋਕੇਸ਼ਨ', 'ସ୍ଥାନ', 'লোকেশ্যন', 'لوکیشن',
    ],
    answers: {
      en: [
        'How to set your farm location for nearest shops:',
        '1. In the Farmer Dashboard, look at the top-right bar.',
        '2. Tap **"Use My GPS"** and allow location access, OR pick your nearest town in **"Change Area..."**.',
        'All shops automatically sort from nearest (km) first!',
      ].join('\n'),
      hi: [
        'अपने खेत के पास की दुकानें देखने के लिए लोकेशन सेट करें:',
        '1. किसान डैशबोर्ड में ऊपर दाईं ओर **"मेरा GPS उपयोग करें"** दबाएँ और अनुमति दें।',
        '2. या **"क्षेत्र बदलें..."** से अपना नजदीकी शहर चुनें। पास की दुकानें सबसे ऊपर दिखेंगी!',
      ].join('\n'),
      te: 'రైతు డ్యాష్‌బోర్డ్‌లో **"నా GPS వాడండి"** నొక్కండి లేదా **"ప్రాంతం మార్చండి..."** లో మీ పట్టణం ఎంచుకోండి. దగ్గర ఉన్న షాపులు పైన కనిపిస్తాయి!',
      ta: 'விவசாயி பக்கத்தில் **"என் GPS"** பொத்தானை அழுத்தவும் அல்லது **"பகுதியை மாற்று..."** மூலம் உங்கள் நகரத்தைத் தேர்ந்தெடுக்கவும்.',
      kn: 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ **"ನನ್ನ GPS ಬಳಸಿ"** ಒತ್ತಿ ಅಥವಾ ಹತ್ತಿರದ ಪಟ್ಟಣವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.',
      ml: 'കർഷക ഡാഷ്‌ബോർഡിൽ **"എന്റെ GPS"** അമർത്തുക അല്ലെങ്കിൽ അടുത്തുള്ള പട്ടണം തിരഞ്ഞെടുക്കുക.',
      mr: 'शेतकरी डॅशबोर्डवर **"माझा GPS वापरा"** दाबा किंवा जवळचे शहर निवडा. जवळची दुकाने वर दिसतील!',
      gu: 'ખેડૂત ડેશબોર્ડમાં **"મારું GPS વાપરો"** દબાવો અથવા નજીકનું શહેર પસંદ કરો.',
      bn: 'কৃষক ড্যাশবোর্ডে **"আমার GPS"** চাপুন অথবা কাছাকাছি শহর বেছে নিন।',
      pa: 'ਕਿਸਾਨ ਡੈਸ਼ਬੋਰਡ ਵਿੱਚ **"ਮੇਰਾ GPS"** ਦਬਾਓ ਜਾਂ ਨੇੜਲਾ ਸ਼ਹਿਰ ਚੁਣੋ।',
      or: 'ଚାଷୀ ଡ୍ୟାସବୋର୍ଡରେ **"ମୋ GPS"** ଦବାନ୍ତୁ କିମ୍ବା ନିକଟସ୍ଥ ସହର ବାଛନ୍ତୁ।',
      as: 'কৃষক ডেশ্বৰ্ডত **"মোৰ GPS"** টিপক বা ওচৰৰ চহৰ বাছনি কৰক।',
      ur: 'کسان ڈیش بورڈ میں **"میرا GPS"** دبائیں یا اپنا قریبی شہر منتخب کریں۔',
    },
    suggestions: ['find_shops', 'search_products', 'delivery_call'],
  },
  {
    id: 'find_shops',
    keywords: [
      'shop', 'nearby', 'nearest', 'store', 'locate', 'address',
      'दुकान', 'पास', 'नजदीकी', 'షాప్', 'దుకాణం', 'దగ్గర', 'கடை', 'அருகிலுள்ள', 'ಅಂಗಡಿ', 'ಹತ್ತಿರದ', 'കട', 'दुकान', 'दुकाने', 'દુકાન', 'দোকান', 'ਦੁਕਾਨ', 'ଦୋକାନ', 'দোকান', 'دکان',
    ],
    answers: {
      en: [
        'How to find nearby agricultural shops:',
        '1. Sign in to the **Farmer Section**.',
        '2. Select **"Nearby Shops"** tab.',
        '3. Each card shows **distance (km)**, **shop photos**, **address**, and **Delivery badge**.',
        '4. Tap **"View Shop & Products"** to see full stock, net weight, and phone number.',
      ].join('\n'),
      hi: [
        'नजदीकी कृषि दुकानें खोजने का तरीका:',
        '1. **किसान विभाग** में लॉगिन करें।',
        '2. **"नजदीकी दुकानें"** टैब चुनें।',
        '3. हर दुकान की **दूरी (km)**, **फोटो**, **पता**, और **डिलीवरी जानकारी** दिखेगी।',
        '4. पूरा स्टॉक और फोन नंबर देखने के लिए दुकान कार्ड पर दबाएँ।',
      ].join('\n'),
      te: '1. **రైతు విభాగం** లో లాగిన్ అయి **"దగ్గరలోని షాపులు"** చూడండి. ప్రతి షాప్ దూరం (km), ఫోటోలు, అడ్రస్ మరియు స్టాక్ వివరాలు కనిపిస్తాయి.',
      ta: '1. **விவசாயி பிரிவு** உள்நுழைந்து **"அருகிலுள்ள கடைகள்"** என்பதைத் தட்டவும். தூரம் (km), புகைப்படம் மற்றும் முகவரி தெரியும்.',
      kn: '1. **ರೈತ ವಿಭಾಗ**ದಲ್ಲಿ ಲಾಗಿನ್ ಆಗಿ **"ಹತ್ತಿರದ ಅಂಗಡಿಗಳು"** ಟ್ಯಾಬ್ ನೋಡಿ. ದೂರ (km) ಮತ್ತು ಸ್ಟಾಕ್ ಕಾಣಿಸುತ್ತದೆ.',
      ml: '1. **കർഷക വിഭാഗത്തിൽ** ലോഗിൻ ചെയ്ത് **"അടുത്തുള്ള കടകൾ"** ടാബ് തുറക്കുക.',
      mr: '1. **शेतकरी विभाग**मध्ये लॉगिन करून **"जवळची दुकाने"** टॅब पहा. अंतर (km) आणि स्टॉक दिसेल.',
      gu: '1. **ખેડૂત વિભાગ**માં લોગિન કરી **"નજીકની દુકાનો"** ટેબ ખોલો.',
      bn: '1. **কৃষক বিভাগ**-এ লগইন করে **"কাছাকাছি দোকান"** ট্যাব দেখুন।',
      pa: '1. **ਕਿਸਾਨ ਭਾਗ** ਵਿੱਚ ਲੌਗਇਨ ਕਰਕੇ **"ਨੇੜਲੀਆਂ ਦੁਕਾਨਾਂ"** ਟੈਬ ਖੋਲ੍ਹੋ।',
      or: '1. **ଚାଷୀ ବିଭାଗ**ରେ ଲଗ୍ଇନ୍ କରି **"ନିକଟସ୍ଥ ଦୋକାନ"** ଟ୍ୟାବ୍ ଦେଖନ୍ତୁ।',
      as: '1. **কৃষক শাখা**ত লগইন কৰি **"ওচৰৰ দোকানসমূহ"** টেব চাওক।',
      ur: '1. **کسان سیکشن** میں لاگ ان کر کے **"قریبی دکانیں"** ٹیب کھولیں۔',
    },
    suggestions: ['search_products', 'delivery_call', 'gps_location'],
  },
  {
    id: 'search_products',
    keywords: [
      'product', 'fertilizer', 'pesticide', 'insecticide', 'urea', 'dap', 'npk', 'search', 'weight', 'price', 'stock',
      'खाद', 'उर्वरक', 'कीटनाशक', 'यूरिया', 'खोजें',
      'ఎరువులు', 'పురుగుమందు', 'యూరియా', 'వెతకండి',
      'உரம்', 'பூச்சிக்கொல்லி', 'தேடு',
      'ರಸಗೊಬ್ಬರ', 'ಕೀಟನಾಶಕ', 'ಹುಡುಕಿ',
      'വളം', 'കീടനാശിനി', 'തിരയുക',
      'खते', 'कीटकनाशके', 'शोधा',
      'ખાતર', 'જંતુનાશક', 'શોધો',
      'সার', 'কীটনাশক', 'খুঁজুন',
      'ਖਾਦ', 'ਕੀਟਨਾਸ਼ਕ', 'ਲੱਭੋ',
      'ସାର', 'କୀଟନାଶକ', 'ଖୋଜନ୍ତୁ',
      'সাৰ', 'কীটনাশক', 'বিচাৰক',
      'کھاد', 'کیڑے مار', 'تلاش',
    ],
    answers: {
      en: [
        'How to search Fertilizers, Pesticides, or Insecticides:',
        '1. Tap **Fertilizers**, **Pesticides**, or **Insecticides** card (or **All Agri Inputs**).',
        '2. Type **Urea**, **DAP**, **NPK**, or a brand name in the search box and tap **Search Shops**.',
        '3. Switch to **"Products List"** to compare **Price (₹)**, **Net Weight**, and **Stock Left**.',
      ].join('\n'),
      hi: [
        'खाद और कीटनाशक खोजने का तरीका:',
        '1. **खाद / उर्वरक**, **फफूंद नाशक**, या **कीटनाशक** कार्ड दबाएँ।',
        '2. सर्च बॉक्स में **Urea**, **DAP**, या **NPK** लिखकर **दुकानें खोजें** दबाएँ।',
        '3. **"उत्पाद सूची"** में कीमत (₹), वजन (Net Weight) और बचा हुआ स्टॉक देखें।',
      ].join('\n'),
      te: '1. **ఎరువులు**, **పురుగుమందులు**, లేదా **క్రిమిసంహారకాలు** కార్డు నొక్కండి.\n2. సెర్చ్ బాక్స్‌లో **Urea / DAP / NPK** రాసి **షాపులు వెతకండి** నొక్కండి.\n3. **"ఉత్పత్తుల జాబితా"** లో ధర, బరువు మరియు స్టాక్ చూడండి.',
      ta: '1. **உரங்கள்** அல்லது **பூச்சிக்கொல்லிகள்** பிரிவைத் தட்டவும்.\n2. தேடல் பெட்டியில் **Urea / DAP** எனத் தட்டச்சு செய்து விலை மற்றும் எடையை ஒப்பிடவும்.',
      kn: '1. **ರಸಗೊಬ್ಬರಗಳು** ಅಥವಾ **ಕೀಟನಾಶಕಗಳು** ಕಾರ್ಡ್ ಒತ್ತಿರಿ.\n2. ಹುಡುಕಾಟ ಬಾಕ್ಸ್‌ನಲ್ಲಿ **Urea / DAP** ಟೈಪ್ ಮಾಡಿ ಬೆಲೆ, ತೂಕ ಮತ್ತು ಸ್ಟಾಕ್ ನೋಡಿ.',
      ml: '1. **വളങ്ങൾ** അല്ലെങ്കിൽ **കീടനാശിനികൾ** വിഭാഗം തിരഞ്ഞെടുത്ത് വിലയും തൂക്കവും താരതമ്യം ചെയ്യുക.',
      mr: '1. **खते** किंवा **कीटकनाशके** निवडा आणि सर्च बॉक्समध्ये **Urea / DAP** शोधून किंमत व वजन पहा.',
      gu: '1. **ખાતર** અથવા **જંતુનાશક** પસંદ કરી સર્ચ બોક્સમાં **Urea / DAP** શોધો.',
      bn: '1. **সার** বা **কীটনাশক** বেছে নিয়ে সার্চ বক্সে **Urea / DAP** লিখে দাম ও ওজন দেখুন।',
      pa: '1. **ਖਾਦਾਂ** ਜਾਂ **ਕੀਟਨਾਸ਼ਕ** ਚੁਣ ਕੇ ਸਰਚ ਬਾਕਸ ਵਿੱਚ **Urea / DAP** ਲਿਖ ਕੇ ਕੀਮਤ ਤੇ ਵਜ਼ਨ ਦੇਖੋ।',
      or: '1. **ସାର** କିମ୍ବା **କୀଟନାଶକ** ବାଛି ସର୍ଚ୍ଚ ବକ୍ସରେ **Urea / DAP** ଲେଖି ଦାମ ଓ ଓଜନ ଦେଖନ୍ତୁ।',
      as: '1. **সাৰ** বা **কীটনাশক** বাছনি কৰি চাৰ্চ বাকচত **Urea / DAP** লিখি দাম আৰু ওজন চাওক।',
      ur: '1. **کھادیں** یا **کیڑے مار دوائیں** منتخب کر کے سرچ باکس میں **Urea / DAP** تلاش کریں۔',
    },
    suggestions: ['delivery_call', 'safety_usage', 'find_shops'],
  },
  {
    id: 'delivery_call',
    keywords: [
      'delivery', 'call', 'phone', 'whatsapp', 'inquiry', 'order', 'contact',
      'डिलीवरी', 'कॉल', 'मँगाएँ', 'డెలివరీ', 'ఫోన్', 'కాల్', 'டெலிவரி', 'அழைப்பது',
      'ಡೆಲಿವರಿ', 'ഡെലിവറി', 'डिलिव्हरी', 'ડિલિવરી', 'ডেলিভারি', 'ਡਿਲੀਵਰੀ', 'ଡେଲିଭରି', 'ডেলিভাৰী', 'ڈیلیوری',
    ],
    answers: {
      en: [
        'How to call a shop or request delivery:',
        '1. Tick **"Delivery Available Only"** next to the search bar to see shops that deliver.',
        '2. Open any shop or product card to tap the **Call** button directly.',
        '3. Or type your message in **Send Inquiry**, tick **Need Delivery**, and tap **Send Inquiry**.',
      ].join('\n'),
      hi: [
        'दुकान को कॉल करने या डिलीवरी मँगाने का तरीका:',
        '1. **"केवल डिलीवरी वाली दुकानें"** पर टिक करें।',
        '2. किसी दुकान या उत्पाद को खोलकर सीधे **Call** बटन दबाएँ।',
        '3. या **Send Inquiry** बॉक्स में अपनी जरूरत लिखकर **Need Delivery** चुनें और भेजें।',
      ].join('\n'),
      te: '1. **"డెలివరీ ఉన్న షాపులు మాత్రమే"** టిక్ చేయండి.\n2. షాప్ లేదా ప్రొడక్ట్ తెరిచి **Call** బటన్ నొక్కండి లేదా **Need Delivery** టిక్ చేసి మెసేజ్ పంపండి.',
      ta: '1. **"டெலிவரி உள்ளவை மட்டும்"** தேர்வு செய்யவும்.\n2. கடையைத் திறந்து நேரடியாக **Call** செய்யலாம் அல்லது **Send Inquiry** அனுப்பலாம்.',
      kn: '1. **"ಡೆಲಿವರಿ ಲಭ್ಯವಿರುವವು ಮಾತ್ರ"** ಟಿಕ್ ಮಾಡಿ.\n2. ಅಂಗಡಿ ತೆರೆದು **Call** ಮಾಡಿ ಅಥವಾ **Send Inquiry** ಕಳುಹಿಸಿ.',
      ml: '1. **"ഡെലിവറി ഉള്ളവ മാത്രം"** ടിക്ക് ചെയ്ത് കട തുറന്ന് **Call** ചെയ്യുകയോ സന്ദേശം അയക്കുകയോ ചെയ്യുക.',
      mr: '1. **"फक्त डिलिव्हरी असलेली दुकाने"** निवडा आणि दुकान उघडून **Call** किंवा **Inquiry** पाठवा.',
      gu: '1. **"માત્ર ડિલિવરી ઉપલબ્ધ"** પસંદ કરી દુકાન ખોલીને **Call** કરો અથવા મેસેજ મોકલો.',
      bn: '1. **"শুধুমাত্র ডেলিভারি আছে"** টিক দিয়ে দোকান খুলে সরাসরি **Call** বা **Inquiry** পাঠান।',
      pa: '1. **"ਸਿਰਫ਼ ਡਿਲੀਵਰੀ ਵਾਲੀਆਂ ਦੁਕਾਨਾਂ"** ਚੁਣੋ ਅਤੇ ਦੁਕਾਨ ਖੋਲ੍ਹ ਕੇ **Call** ਜਾਂ **Inquiry** ਭੇਜੋ।',
      or: '1. **"କେବଳ ଡେଲିଭରି ଥିବା ଦୋକାନ"** ବାଛି ଦୋକାନ ଖୋଲି **Call** କିମ୍ବା **Inquiry** ପଠାନ୍ତୁ।',
      as: '1. **"কেৱল ডেলিভাৰী থকা দোকান"** বাছনি কৰি দোকান খুলি **Call** বা **Inquiry** পঠিয়াওক।',
      ur: '1. **"صرف ڈیلیوری والی دکانیں"** منتخب کریں اور دکان کھول کر **Call** یا **Inquiry** بھیجیں۔',
    },
    suggestions: ['safety_usage', 'gps_location', 'feedback'],
  },
  {
    id: 'shop_setup',
    keywords: ['shop owner', 'register shop', 'my shop', 'profile', 'upload photo', 'प्रोफाइल', 'షాప్ ప్రొఫైల్'],
    answers: {
      en: '1. Sign in under **Shop Owner Section**.\n2. Open **Shop Profile & Photos** tab.\n3. Enter Shop Name, Phone, WhatsApp, Address, GPS, Delivery info, and upload 1–2 Shop Photos, then save.',
      hi: '1. **दुकान मालिक विभाग** में लॉगिन करें।\n2. **दुकान प्रोफाइल और फोटो** टैब में दुकान का नाम, फोन, पता, लोकेशन व फोटो भरकर सेव करें।',
      te: '1. **షాప్ యజమాని విభాగం** లో లాగిన్ అయి **షాప్ ప్రొఫైల్ & ఫోటోలు** ట్యాబ్‌లో షాప్ పేరు, ఫోన్, అడ్రస్ మరియు ఫోటోలు సేవ్ చేయండి.',
    },
    suggestions: ['shop_inventory', 'shop_inquiries'],
  },
  {
    id: 'shop_inventory',
    keywords: ['barcode', 'scan', 'inventory', 'add product', 'plus', 'minus', 'बारकोड', 'బార్‌కోడ్'],
    answers: {
      en: '1. Open **Products & Barcode** tab.\n2. Tap **Scan Barcode** or enter product details manually, then publish live.\n3. Use **+ / −** buttons to update stock anytime.',
      hi: '1. **उत्पाद और बारकोड** टैब खोलें।\n2. **Scan Barcode** दबाकर उत्पाद जोड़ें और **+ / −** से स्टॉक अपडेट करें।',
      te: '1. **ఉత్పత్తులు & బార్‌కోడ్** ట్యాబ్ తెరిచి **Scan Barcode** ద్వారా ఉత్పత్తులు జోడించండి. **+ / −** తో స్టాక్ మార్చవచ్చు.',
    },
    suggestions: ['shop_inquiries', 'shop_setup'],
  },
  {
    id: 'shop_inquiries',
    keywords: ['inquiries', 'farmer inquiry', 'requests', 'पूछताछ', 'అభ్యర్థనలు'],
    answers: {
      en: 'Open the **Farmer Inquiries** tab in Shop Owner Dashboard to view farmer messages, delivery requests, and phone numbers.',
      hi: 'दुकान डैशबोर्ड में **किसानों की पूछताछ** टैब खोलकर किसानों के संदेश और फोन नंबर देखें।',
      te: 'షాప్ డ్యాష్‌బోర్డ్‌లో **రైతు అభ్యర్థనలు** ట్యాబ్ తెరిచి రైతుల ఫోన్ నంబర్లు మరియు మెసేజ్‌లు చూడండి.',
    },
    suggestions: ['shop_inventory', 'shop_setup'],
  },
  {
    id: 'safety_usage',
    keywords: ['safe', 'safety', 'verify', 'genuine', 'expiry', 'net weight'],
    answers: {
      en: 'Always check **Net Weight**, **Dosage**, **Price**, and **Stock** on the site, call the shop to confirm, and verify the **seal & expiry date** on the packet before buying.',
    },
    suggestions: ['search_products', 'delivery_call'],
  },
  {
    id: 'feedback',
    keywords: ['feedback', 'support', 'complaint', 'query', 'admin'],
    answers: {
      en: 'After signing in, tap **Queries & Feedback** in the top bar (or bottom of the page) to send a message directly to our support team.',
    },
    suggestions: ['find_shops', 'search_products'],
  },
];

const OVERVIEW_ANSWERS = {
  en: [
    "Welcome to **Farmer's Connect**! Use this website in 3 easy steps:",
    '1. **Sign In or Register**: Pick **Farmer Section**, enter your 10-digit mobile number & village/town.',
    '2. **Browse & Compare**: Select **Fertilizers**, **Pesticides**, or **Insecticides**, set your **GPS Location**, and check nearest shops, net weight & live stock.',
    '3. **Call or Request Delivery**: Tap a shop or product to call directly or send a delivery inquiry.',
  ].join('\n'),
  hi: [
    "**Farmer's Connect** में आपका स्वागत है! यह वेबसाइट किसानों को पास की दुकानों पर सही खाद व कीटनाशक खोजने में मदद करती है:",
    '1. **लॉगिन / रजिस्टर**: **किसान विभाग** चुनकर मोबाइल नंबर और गाँव/शहर से खाता बनाएँ।',
    '2. **खोजें और तुलना करें**: **खाद**, **कीटनाशक** चुनें और नजदीकी दुकानों में कीमत, वजन और स्टॉक देखें।',
    '3. **कॉल या डिलीवरी**: दुकानदार को सीधे कॉल करें या डिलीवरी के लिए संदेश भेजें।',
  ].join('\n'),
  te: [
    "**Farmer's Connect** కు స్వాగతం! ఈ వెబ్‌సైట్ రైతులు తమ దగ్గరలోని షాపుల్లో ఎరువులు & పురుగుమందులు కనుగొనడానికి సహాయపడుతుంది:",
    '1. **లాగిన్ / రిజిస్టర్**: **రైతు విభాగం** ఎంచుకుని మీ మొబైల్ నంబర్ & ఊరు ఇవ్వండి.',
    '2. **వెతకండి**: **ఎరువులు**, **పురుగుమందులు** విభాగాల్లో ధర, బరువు మరియు స్టాక్ చూడండి.',
    '3. **ఫోన్ / డెలివరీ**: షాప్‌కు నేరుగా ఫోన్ చేయండి లేదా డెలివరీ అభ్యర్థన పంపండి.',
  ].join('\n'),
  ta: "**Farmer's Connect** வரவேற்கிறது! அருகிலுள்ள கடைகளில் உரம் மற்றும் பூச்சிக்கொல்லிகள், விலை, எடை மற்றும் இருப்பைச் சரிபார்த்து நேரடியாக அழைக்கலாம்.",
  kn: "**Farmer's Connect** ಗೆ ಸ್ವಾಗತ! ಹತ್ತಿರದ ಅಂಗಡಿಗಳಲ್ಲಿ ರಸಗೊಬ್ಬರ, ಕೀಟನಾಶಕ, ಬೆಲೆ, ತೂಕ ಮತ್ತು ಸ್ಟಾಕ್ ನೋಡಿ ನೇರವಾಗಿ ಕರೆ ಮಾಡಬಹುದು.",
  ml: "**Farmer's Connect**-ലേക്ക് സ്വാഗതം! അടുത്തുള്ള കടകളിലെ വളങ്ങളും കീടനാശിനികളും വിലയും തൂക്കവും പരിശോധിച്ച് നേരിട്ട് വിളിക്കാം.",
  mr: "**Farmer's Connect** मध्ये स्वागत आहे! जवळच्या कृषी दुकानातील खते व कीटकनाशकांचे दर, वजन आणि स्टॉक तपासून थेट कॉल करा.",
  gu: "**Farmer's Connect** માં આપનું સ્વાગત છે! નજીકની દુકાનોમાં ખાતર અને જંતુનાશકના ભાવ, વજન અને સ્ટોક જોઈને સીધો કોલ કરો.",
  bn: "**Farmer's Connect**-এ স্বাগতম! কাছাকাছি দোকানে সার ও কীটনাশকের দাম, ওজন এবং স্টক দেখে সরাসরি কল করুন।",
  pa: "**Farmer's Connect** ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ! ਨੇੜਲੀਆਂ ਦੁਕਾਨਾਂ ਵਿੱਚ ਖਾਦ ਅਤੇ ਕੀਟਨਾਸ਼ਕਾਂ ਦੀ ਕੀਮਤ, ਵਜ਼ਨ ਅਤੇ ਸਟਾਕ ਦੇਖ ਕੇ ਸਿੱਧਾ ਕਾਲ ਕਰੋ।",
  or: "**Farmer's Connect** କୁ ସ୍ୱାଗତ! ନିକଟସ୍ଥ ଦୋକାନରେ ସାର ଓ କୀଟନାଶକର ଦାମ, ଓଜନ ଏବଂ ଷ୍ଟକ୍ ଦେଖି ସିଧାସଳଖ କଲ୍ କରନ୍ତୁ।",
  as: "**Farmer's Connect**-লৈ স্বাগতম! ওচৰৰ দোকানত সাৰ আৰু কীটনাশকৰ দাম, ওজন আৰু ষ্টক চাই পোনপটীয়াকৈ কল কৰক।",
  ur: "**Farmer's Connect** میں خوش آمدید! قریبی دکانوں پر کھاد اور کیڑے مار دواؤں کی قیمت، وزن اور اسٹاک دیکھ کر براہ راست کال کریں۔",
};

function matchBuiltInIntent(message, role) {
  const text = String(message || '').trim().toLowerCase();
  if (!text) {
    return INTENTS.find((i) => i.id === (role === 'shop_owner' ? 'shop_setup' : 'find_shops'));
  }

  let best = null;
  let bestScore = 0;

  for (const intent of INTENTS) {
    let score = 0;
    for (const kw of intent.keywords) {
      const lowerKw = kw.toLowerCase();
      if (text.includes(lowerKw)) {
        score += lowerKw.length >= 6 ? 2 : 1;
      } else if (lowerKw.includes(' ')) {
        const parts = lowerKw.split(/\s+/).filter(Boolean);
        if (parts.length > 1 && parts.every((p) => text.includes(p))) {
          score += 1.5;
        }
      }
    }
    if (role === 'shop_owner' && intent.id.startsWith('shop_')) {
      score += 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }

  return bestScore > 0 ? best : null;
}

async function callGeminiGuide({ message, language, role, currentView, history = [] }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const langName = LANGUAGE_NAMES[language] || 'simple English';
  const systemInstruction = [
    "You are Kisan AI Guide, a patient, friendly assistant embedded inside the Farmer's Connect website.",
    'Your job is to instruct farmers and shop owners who may never have used a website before.',
    `Always reply in ${langName} using short, clear numbered steps (max 120 words).`,
    `Current user role: ${role || 'guest'}. Current view: ${currentView || 'portal'}.`,
    'Key UI features: Auth screen (Farmer Section / Shop Owner Section, Login / Register, 10-digit Mobile Phone or Email, Forgot password?, GPS location), Farmer Dashboard (Use My GPS / Change Area, Search, Delivery Available Only, Fertilizers/Pesticides/Insecticides categories, Nearby Shops vs Products List, Call & Send Inquiry), Shop Owner Dashboard (Shop Profile & Photos, Products & Barcode scan, + / - stock, Farmer Inquiries).',
    'Do not invent features that are not listed above.',
  ].join('\n');

  const contents = [
    ...history.slice(-4).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: String(m.text || '').slice(0, 500) }],
    })),
    { role: 'user', parts: [{ text: String(message || '') }] },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: { temperature: 0.3, maxOutputTokens: 320 },
    }),
  });

  if (!resp.ok) return null;
  const data = await resp.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return reply || null;
}

export async function generateGuideResponse({ message, language = 'en', role = 'guest', currentView = 'portal', history = [] }) {
  const lang = SUPPORTED_LANGUAGES.has(language) ? language : 'en';
  const cleanMsg = String(message || '').trim();

  if (process.env.GEMINI_API_KEY && cleanMsg) {
    try {
      const llmReply = await callGeminiGuide({ message: cleanMsg, language: lang, role, currentView, history });
      if (llmReply) {
        return {
          reply: llmReply,
          mode: 'gemini',
          language: lang,
          suggestions: role === 'shop_owner'
            ? ['shop_setup', 'shop_inventory', 'shop_inquiries']
            : role === 'farmer'
              ? ['find_shops', 'search_products', 'delivery_call']
              : ['register', 'login', 'find_shops'],
        };
      }
    } catch (err) {
      console.warn('Gemini guide fallback to built-in guide:', err.message);
    }
  }

  const matched = matchBuiltInIntent(cleanMsg, role);
  if (matched) {
    return {
      reply: matched.answers[lang] || matched.answers.en,
      intentId: matched.id,
      mode: 'built-in',
      language: lang,
      suggestions: matched.suggestions || [],
    };
  }

  return {
    reply: OVERVIEW_ANSWERS[lang] || OVERVIEW_ANSWERS.en,
    intentId: 'overview',
    mode: 'built-in',
    language: lang,
    suggestions:
      role === 'shop_owner'
        ? ['shop_setup', 'shop_inventory', 'shop_inquiries']
        : role === 'farmer'
          ? ['gps_location', 'search_products', 'delivery_call']
          : ['register', 'login', 'find_shops'],
  };
}
