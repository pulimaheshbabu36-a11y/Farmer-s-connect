const SUPPORTED_LANGUAGES = new Set(['en', 'te', 'hi']);

const INTENTS = [
  {
    id: 'register',
    keywords: [
      'register', 'create account', 'farmer account', 'new account', 'sign up', 'signup', 'join', 'account', 'create',
      'ఖాతా', 'రిజిస్టర్', 'కొత్త ఖాతా', 'నమోదు', 'తెరవాలి',
      'खाता', 'रजिस्टर', 'नया खाता', 'साइन अप', 'बनाएँ',
    ],
    answers: {
      en: [
        'How to create your account in 4 easy steps:',
        '1. Choose **Farmer Section** (to buy inputs) or **Shop Owner Section** (if you own an agri shop).',
        '2. Tap the **Register** button on the right side of the sign-in box.',
        '3. Enter your **Name**, **10-digit Mobile Number** (or Email), **Password**, and select your **Location** (or tap Use GPS).',
        '4. Tap **Create Account**. Next time you can sign in with one tap!',
      ].join('\n'),
      te: [
        'కొత్త ఖాతా తెరవడం చాలా సులభం (4 దశలు):',
        '1. ముందుగా **Farmer Section** (రైతుల కోసం) లేదా **Shop Owner Section** (షాప్ యజమానుల కోసం) ఎంచుకోండి.',
        '2. కుడివైపు ఉన్న **Register** బటన్ పై నొక్కండి.',
        '3. మీ **పేరు**, **10 అంకెల మొబైల్ నంబర్**, **పాస్‌వర్డ్**, మరియు మీ **ఊరు/లొకేషన్** ఇవ్వండి.',
        '4. చివరగా **Create Account** నొక్కండి. వెంటనే వెబ్‌సైట్ ఉపయోగించవచ్చు!',
      ].join('\n'),
      hi: [
        'नया खाता बनाना बहुत आसान है (4 आसान चरण):',
        '1. पहले **Farmer Section** (किसानों के लिए) या **Shop Owner Section** (दुकान मालिकों के लिए) चुनें।',
        '2. दाईं तरफ **Register** बटन दबाएँ।',
        '3. अपना **नाम**, **10 अंकों का मोबाइल नंबर**, **पासवर्ड** और अपना **स्थान (Location)** भरें।',
        '4. **Create Account** दबाएँ — आपका खाता तुरंत बन जाएगा!',
      ].join('\n'),
    },
    suggestions: ['login', 'gps_location', 'find_shops'],
  },
  {
    id: 'login',
    keywords: [
      'login', 'log in', 'sign in', 'signin', 'enter', 'open account', 'google',
      'లాగిన్', 'సైన్ ఇన్', 'ప్రవేశించండి',
      'लॉगिन', 'साइन इन', 'खोलें',
    ],
    answers: {
      en: [
        'How to Sign In:',
        '1. Pick **Farmer Section** or **Shop Owner Section**.',
        '2. Choose **Mobile Phone** (enter your 10-digit number + password) OR **Email & Password**.',
        '3. Keep **"Remember this account for 30 days"** checked so you stay signed in.',
        '4. Tap **Sign In** (or **Continue with Google** if email sign-in is enabled).',
      ].join('\n'),
      te: [
        'లాగిన్ అవ్వడానికి సులభమైన దశలు:',
        '1. **Farmer Section** లేదా **Shop Owner Section** ఎంచుకోండి.',
        '2. **Mobile Phone** ఎంచుకుని మీ 10 అంకెల మొబైల్ నంబర్ మరియు పాస్‌వర్డ్ టైప్ చేయండి.',
        '3. **"Remember this account for 30 days"** టిక్ ఉంచితే మళ్ళీ పాస్‌వర్డ్ అడగదు.',
        '4. **Sign In** బటన్ పై నొక్కండి.',
      ].join('\n'),
      hi: [
        'लॉगिन करने के आसान चरण:',
        '1. **Farmer Section** या **Shop Owner Section** चुनें।',
        '2. **Mobile Phone** चुनकर अपना 10 अंकों का नंबर और पासवर्ड डालें।',
        '3. **"Remember this account for 30 days"** पर टिक रखें ताकि बार-बार लॉगिन न करना पड़े।',
        '4. **Sign In** बटन दबाएँ।',
      ].join('\n'),
    },
    suggestions: ['forgot_password', 'register', 'find_shops'],
  },
  {
    id: 'forgot_password',
    keywords: [
      'forgot', 'password', 'reset', 'recover', 'cant login', "can't login",
      'పాస్‌వర్డ్', 'మర్చిపోయాను', 'రీసెట్',
      'पासवर्ड', 'भूल', 'रीसेट',
    ],
    answers: {
      en: [
        'If you forgot your password:',
        '1. On the Login screen, tap **"Forgot password?"** right above the password box.',
        '2. Enter your registered **Mobile Number** (or Email) and set a **New Password**.',
        '3. Tap **Reset Password** and then sign in with your new password.',
      ].join('\n'),
      te: [
        'పాస్‌వర్డ్ మర్చిపోతే ఇలా చేయండి:',
        '1. లాగిన్ బాక్స్‌లో పాస్‌వర్డ్ పైన ఉన్న **"Forgot password?"** నొక్కండి.',
        '2. మీ మొబైల్ నంబర్ (లేదా ఇమెయిల్) మరియు కొత్త పాస్‌వర్డ్ ఇవ్వండి.',
        '3. **Reset Password** నొక్కి కొత్త పాస్‌వర్డ్‌తో లాగిన్ అవ్వండి.',
      ].join('\n'),
      hi: [
        'अगर आप पासवर्ड भूल गए हैं:',
        '1. लॉगिन बॉक्स में पासवर्ड के ऊपर **"Forgot password?"** दबाएँ।',
        '2. अपना रजिस्टर्ड मोबाइल नंबर (या ईमेल) और नया पासवर्ड डालें।',
        '3. **Reset Password** दबाएँ और नए पासवर्ड से लॉगिन करें।',
      ].join('\n'),
    },
    suggestions: ['login', 'register'],
  },
  {
    id: 'gps_location',
    keywords: [
      'gps', 'location', 'area', 'village', 'town', 'city', 'distance', 'km',
      'లొకేషన్', 'జిపిఎస్', 'గ్రామం', 'ఊరు', 'దూరం',
      'लोकेशन', 'जीपीएस', 'गाँव', 'शहर', 'दूरी',
    ],
    answers: {
      en: [
        'How to set your farm location so you see the nearest shops:',
        '1. Inside the Farmer Dashboard, look at the top-right bar.',
        '2. Tap the green **"Use My GPS"** button and allow location access in your phone/browser.',
        '3. Or tap **"Change Area..."** to pick your nearest town (like Mangalagiri, Tenali, Guntur, or Vijayawada).',
        'All shops automatically sort from nearest (km) to farthest!',
      ].join('\n'),
      te: [
        'మీ దగ్గరలోని షాపులను చూడటానికి లొకేషన్ ఇలా సెట్ చేయండి:',
        '1. రైతు డ్యాష్‌బోర్డ్ పైభాగంలో కుడివైపు చూడండి.',
        '2. ఆకుపచ్చ రంగు **"Use My GPS"** బటన్ నొక్కి లొకేషన్ అనుమతి ఇవ్వండి.',
        '3. లేదా **"Change Area..."** నొక్కి మీ దగ్గరలోని పట్టణం ఎంచుకోండి.',
        'వెంటనే తక్కువ దూరం (km) లో ఉన్న షాపులు పైన కనిపిస్తాయి!',
      ].join('\n'),
      hi: [
        'अपने खेत के पास की दुकानें देखने के लिए लोकेशन सेट करें:',
        '1. किसान डैशबोर्ड के ऊपर दाईं तरफ देखें।',
        '2. हरे **"Use My GPS"** बटन को दबाएँ और लोकेशन की अनुमति दें।',
        '3. या **"Change Area..."** से अपना नजदीकी शहर/कस्बा चुनें।',
        'सभी दुकानें सबसे कम दूरी (km) के हिसाब से दिखने लगेंगी!',
      ].join('\n'),
    },
    suggestions: ['find_shops', 'search_products', 'delivery_call'],
  },
  {
    id: 'find_shops',
    keywords: [
      'shop', 'nearby', 'nearest', 'store', 'find shop', 'locate', 'photo', 'address',
      'షాప్', 'దుకాణం', 'దగ్గర', 'అడ్రస్',
      'दुकान', 'पास', 'नजदीकी', 'पता',
    ],
    answers: {
      en: [
        'How to find nearby agricultural shops:',
        '1. Sign in to the **Farmer Section**.',
        '2. Make sure **"📍 Nearby Shops"** view is selected.',
        '3. You will see each shop’s **distance (km)**, **photos**, **address**, **available products**, and **Delivery badge**.',
        '4. Tap **"View Shop & Products"** on any shop card to see full stock, net weight, and phone number.',
      ].join('\n'),
      te: [
        'దగ్గరలోని ఎరువుల/పురుగుమందుల షాపులు చూడటానికి:',
        '1. **Farmer Section** లోకి లాగిన్ అవ్వండి.',
        '2. **"📍 Nearby Shops"** ట్యాబ్ ఎంచుకోండి.',
        '3. ప్రతి షాప్ ఎంత దూరం (km) లో ఉంది, షాప్ ఫోటోలు, అడ్రస్ మరియు డెలివరీ వివరాలు కనిపిస్తాయి.',
        '4. పూర్తి స్టాక్, ధర, బరువు మరియు ఫోన్ నంబర్ కోసం **"View Shop & Products"** నొక్కండి.',
      ].join('\n'),
      hi: [
        'नजदीकी कृषि दुकानें खोजने के लिए:',
        '1. **Farmer Section** में लॉगिन करें।',
        '2. **"📍 Nearby Shops"** टैब चुनें।',
        '3. हर दुकान की **दूरी (km)**, **फोटो**, **पता**, और **डिलीवरी जानकारी** दिखेगी।',
        '4. पूरा स्टॉक, वजन, कीमत और फोन नंबर देखने के लिए **"View Shop & Products"** दबाएँ।',
      ].join('\n'),
    },
    suggestions: ['search_products', 'delivery_call', 'gps_location'],
  },
  {
    id: 'search_products',
    keywords: [
      'product', 'fertilizer', 'pesticide', 'insecticide', 'urea', 'dap', 'npk', 'spray',
      'search', 'weight', 'price', 'stock', 'category', 'dosage',
      'ఎరువులు', 'పురుగుమందు', 'యూరియా', 'వెతకండి', 'ధర', 'బరువు', 'స్టాక్',
      'खाद', 'उर्वरक', 'कीटनाशक', 'यूरिया', 'खोजें', 'कीमत', 'वजन', 'स्टॉक',
    ],
    answers: {
      en: [
        'How to search & verify Fertilizers, Pesticides, or Insecticides:',
        '1. Tap one of the category cards: **Fertilizers**, **Pesticides**, or **Insecticides** (or **All Agri Inputs**).',
        '2. Type a product or brand name (like **Urea**, **DAP**, **NPK**, or **Neem**) in the search bar and tap **Search Shops**.',
        '3. Switch to **"📦 Products List"** to compare **Price (₹)**, **Net Weight (kg/L)**, and **Stock Left** across shops.',
        '4. Tap any product to check its **Dosage**, **Description**, and **Shop Contact**.',
      ].join('\n'),
      te: [
        'ఎరువులు, పురుగుమందులు వెతకడం ఎలా:',
        '1. **Fertilizers (ఎరువులు)**, **Pesticides (తెగులు మందులు)**, లేదా **Insecticides (పురుగు మందులు)** కార్డు పై నొక్కండి.',
        '2. సెర్చ్ బాక్స్‌లో **Urea**, **DAP**, **NPK** వంటి పేరు టైప్ చేసి **Search Shops** నొక్కండి.',
        '3. **"📦 Products List"** పై నొక్కితే ధర (₹), **Net Weight (బరువు)**, మరియు **స్టాక్** స్పష్టంగా కనిపిస్తాయి.',
        '4. మందు వాడే విధానం (**Dosage**) మరియు షాప్ నంబర్ కోసం ప్రొడక్ట్ పై నొక్కండి.',
      ].join('\n'),
      hi: [
        'खाद, कीटनाशक और दवाई खोजने का तरीका:',
        '1. **Fertilizers (खाद)**, **Pesticides**, या **Insecticides** कार्ड पर दबाएँ।',
        '2. सर्च बॉक्स में **Urea**, **DAP**, **NPK** या ब्रांड का नाम लिखकर **Search Shops** दबाएँ।',
        '3. **"📦 Products List"** में जाकर **कीमत (₹)**, **वजन (Net Weight)** और **स्टॉक** की तुलना करें।',
        '4. किसी भी उत्पाद पर क्लिक करके उसकी **मात्रा (Dosage)** और दुकान की जानकारी देखें।',
      ].join('\n'),
    },
    suggestions: ['delivery_call', 'safety_usage', 'find_shops'],
  },
  {
    id: 'delivery_call',
    keywords: [
      'delivery', 'call', 'phone', 'whatsapp', 'inquiry', 'order', 'contact', 'message',
      'డెలివరీ', 'ఫోన్', 'కాల్', 'మెసేజ్', 'ఆర్డర్',
      'डिलीवरी', 'कॉल', 'फोन', 'संपर्क', 'ऑर्डर', 'संदेश',
    ],
    answers: {
      en: [
        'How to call a shop or request home/farm delivery:',
        '1. Tick **"Delivery Available Only"** next to the search bar if you want shops that deliver.',
        '2. Open a shop or product card to see the **Call Shop** phone button and **Delivery notes**.',
        '3. To send a written message, type your quantity or question in the **Send Inquiry** box, tick **"Need Delivery"**, and tap **Send Inquiry**.',
        'Tip: Always call the shop owner to confirm stock and delivery charge before travelling.',
      ].join('\n'),
      te: [
        'షాప్‌కు ఫోన్ చేయడం లేదా డెలివరీ అడగడం ఎలా:',
        '1. డెలివరీ చేసే షాపుల కోసమైతే **"Delivery Available Only"** బాక్స్‌ను టిక్ చేయండి.',
        '2. ఏదైనా షాప్ లేదా ప్రొడక్ట్ తెరిచి **Call** బటన్ ద్వారా నేరుగా మాట్లాడవచ్చు.',
        '3. లేదా **Send Inquiry** బాక్స్‌లో మీకు కావాల్సిన పరిమాణం రాసి **"Need Delivery"** టిక్ చేసి **Send Inquiry** నొక్కండి.',
      ].join('\n'),
      hi: [
        'दुकान को कॉल करने या डिलीवरी मँगाने का तरीका:',
        '1. डिलीवरी वाली दुकानें देखने के लिए सर्च बार के पास **"Delivery Available Only"** पर टिक करें।',
        '2. किसी दुकान या उत्पाद को खोलें — वहाँ **Call** बटन और डिलीवरी विवरण मिलेगा।',
        '3. **Send Inquiry** बॉक्स में अपनी जरूरत लिखें, **"Need Delivery"** चुनें और **Send Inquiry** दबाएँ।',
      ].join('\n'),
    },
    suggestions: ['safety_usage', 'gps_location', 'feedback'],
  },
  {
    id: 'shop_setup',
    keywords: [
      'shop owner', 'register shop', 'my shop', 'profile', 'upload photo', 'shop photo',
      'షాప్ యజమాని', 'షాప్ వివరాలు', 'ఫోటో అప్లోడ్',
      'दुकान मालिक', 'दुकान प्रोफाइल', 'फोटो अपलोड',
    ],
    answers: {
      en: [
        'For Shop Owners — How to set up your shop:',
        '1. Sign in under **Shop Owner Section**.',
        '2. Open the **Shop Profile** tab.',
        '3. Enter your **Shop Name**, **Phone & WhatsApp**, **Full Address**, **GPS Location**, and **Delivery Availability**.',
        '4. Upload 1–2 clear **Shop Photos** so farmers trust and recognize your shop, then tap **Save Shop Profile**.',
      ].join('\n'),
      te: [
        'షాప్ యజమానుల కోసం — మీ షాప్ వివరాలు ఎలా నమోదు చేయాలి:',
        '1. **Shop Owner Section** ద్వారా లాగిన్ అవ్వండి.',
        '2. **Shop Profile** ట్యాబ్ తెరవండి.',
        '3. షాప్ పేరు, ఫోన్ నంబర్, వాట్సాప్, పూర్తి అడ్రస్, మరియు డెలివరీ వివరాలు ఇవ్వండి.',
        '4. షాప్ ఫోటో అప్‌లోడ్ చేసి **Save Shop Profile** నొక్కండి.',
      ].join('\n'),
      hi: [
        'दुकान मालिकों के लिए — अपनी दुकान कैसे सेटअप करें:',
        '1. **Shop Owner Section** में लॉगिन करें।',
        '2. **Shop Profile** टैब खोलें।',
        '3. दुकान का नाम, फोन/व्हाट्सऐप नंबर, पता, लोकेशन और डिलीवरी की जानकारी भरें।',
        '4. दुकान की फोटो अपलोड करें और **Save Shop Profile** दबाएँ।',
      ].join('\n'),
    },
    suggestions: ['shop_inventory', 'shop_inquiries'],
  },
  {
    id: 'shop_inventory',
    keywords: [
      'barcode', 'scan', 'inventory', 'add product', 'plus', 'minus', 'publish',
      'బార్‌కోడ్', 'స్కాన్', 'స్టాక్', 'జతచేయండి',
      'बारकोड', 'स्कैन', 'इन्वेंटरी', 'उत्पाद जोड़ें',
    ],
    answers: {
      en: [
        'For Shop Owners — Adding products & updating stock:',
        '1. Go to the **Inventory** tab in Shop Owner Dashboard.',
        '2. Tap **Scan Barcode** to scan a product packet with your camera, or fill in Product Name, Category, Net Weight, Price, and Quantity.',
        '3. Tap **Add & Publish Product** so nearby farmers see it immediately.',
        '4. Use the **+ / −** buttons on any product card to update stock anytime!',
      ].join('\n'),
      te: [
        'షాప్ యజమానుల కోసం — ప్రొడక్ట్స్ మరియు స్టాక్ అప్‌డేట్:',
        '1. **Inventory** ట్యాబ్ లోకి వెళ్ళండి.',
        '2. కెమెరాతో **Scan Barcode** నొక్కి స్కాన్ చేయండి లేదా పేరు, బరువు, ధర, స్టాక్ వివరాలు ఇవ్వండి.',
        '3. **Add & Publish Product** నొక్కగానే రైతులకు కనిపిస్తుంది.',
        '4. స్టాక్ పెంచడానికి లేదా తగ్గించడానికి **+ / −** బటన్లు వాడండి.',
      ].join('\n'),
      hi: [
        'दुकान मालिकों के लिए — उत्पाद जोड़ना और स्टॉक बदलना:',
        '1. **Inventory** टैब में जाएँ।',
        '2. कैमरे से **Scan Barcode** दबाकर पैकेट स्कैन करें, या नाम, श्रेणी, वजन और कीमत भरें।',
        '3. **Add & Publish Product** दबाएँ ताकि किसान इसे देख सकें।',
        '4. स्टॉक कम या ज्यादा करने के लिए **+ / −** बटन का उपयोग करें।',
      ].join('\n'),
    },
    suggestions: ['shop_inquiries', 'shop_setup'],
  },
  {
    id: 'shop_inquiries',
    keywords: [
      'inquiries', 'farmer inquiry', 'requests', 'replies',
      'రైతు ప్రశ్నలు', 'అభ్యర్థనలు',
      'किसान पूछताछ', 'अनुरोध',
    ],
    answers: {
      en: [
        'For Shop Owners — Checking farmer inquiries:',
        '1. Open the **Farmer Inquiries** tab in your Shop Owner Dashboard.',
        '2. You will see each farmer’s name, phone number, requested product, delivery request, and message.',
        '3. Call the farmer directly or mark the inquiry as responded.',
      ].join('\n'),
      te: [
        'రైతుల అభ్యర్థనలు చూడటానికి **Farmer Inquiries** ట్యాబ్ తెరిచి వారి ఫోన్ నంబర్ ద్వారా సంప్రదించవచ్చు.',
      ].join('\n'),
      hi: [
        'किसानों की पूछताछ देखने के लिए **Farmer Inquiries** टैब खोलें और दिए गए फोन नंबर पर संपर्क करें।',
      ].join('\n'),
    },
    suggestions: ['shop_inventory', 'shop_setup'],
  },
  {
    id: 'safety_usage',
    keywords: [
      'safe', 'safety', 'verify', 'genuine', 'real', 'fake', 'net weight', 'expiry',
      'జాగ్రత్త', 'అసలు', 'గడువు',
      'सुरक्षा', 'असली', 'जांच',
    ],
    answers: {
      en: [
        'Smart Farmer Checklist before buying:',
        '1. Check the **Net Weight** (kg / ml / L) and **Dosage** shown on the product card.',
        '2. Confirm the **Price** and **In Stock** count with the shop owner by calling first.',
        '3. At the shop or on delivery, inspect the **seal**, **batch number**, and **expiry date** on the bag/bottle.',
      ].join('\n'),
      te: [
        'కొనే ముందు రైతులు పాటించాల్సిన జాగ్రత్తలు:',
        '1. ప్రొడక్ట్ కార్డులో **Net Weight (బరువు)** మరియు **Dosage** చూడండి.',
        '2. వెళ్ళే ముందు షాప్‌కు ఫోన్ చేసి ధర మరియు స్టాక్ నిర్ధారించుకోండి.',
        '3. కొనుగోలు సమయంలో ప్యాకెట్ **సీల్** మరియు **గడువు తేదీ (Expiry Date)** తప్పకుండా తనిఖీ చేయండి.',
      ].join('\n'),
      hi: [
        'खरीदने से पहले किसान भाई इन बातों का ध्यान रखें:',
        '1. उत्पाद कार्ड पर **वजन (Net Weight)** और **मात्रा (Dosage)** देखें।',
        '2. जाने से पहले दुकानदार को कॉल करके कीमत और स्टॉक पक्का करें।',
        '3. खरीदते समय पैकेट की **सील** और **एक्सपायरी डेट** जरूर जांचें।',
      ].join('\n'),
    },
    suggestions: ['search_products', 'delivery_call'],
  },
  {
    id: 'feedback',
    keywords: [
      'feedback', 'help', 'support', 'problem', 'complaint', 'query', 'admin',
      'సహాయం', 'సమస్య', 'ఫిర్యాదు',
      'मदद', 'सहायता', 'समस्या', 'शिकायत',
    ],
    answers: {
      en: [
        'Need human support or want to report an issue?',
        '1. After signing in, tap **"Queries & Feedback"** in the top-right bar (or at the bottom of the page).',
        '2. Write your question or issue and submit — our team receives it directly.',
      ].join('\n'),
      te: [
        'సహాయం లేదా ఫిర్యాదు పంపడానికి లాగిన్ అయ్యాక పైన ఉన్న **"Queries & Feedback"** బటన్ నొక్కండి.',
      ].join('\n'),
      hi: [
        'मदद या शिकायत भेजने के लिए लॉगिन के बाद ऊपर **"Queries & Feedback"** बटन दबाएँ।',
      ].join('\n'),
    },
    suggestions: ['find_shops', 'search_products'],
  },
];

const OVERVIEW_ANSWERS = {
  en: [
    'Welcome to **Farmer’s Connect**! Here is how the website works in 3 simple steps:',
    '1. **Sign In or Register**: Choose **Farmer Section**, tap Register (or Login), and enter your 10-digit mobile number & village/town.',
    '2. **Browse & Compare**: Pick **Fertilizers**, **Pesticides**, or **Insecticides**, set your **GPS Location**, and see the nearest shops with live stock, price, and net weight.',
    '3. **Call or Request Delivery**: Tap any shop or product to call the shop owner directly or send a delivery inquiry.',
  ].join('\n'),
  te: [
    '**Farmer’s Connect** కు స్వాగతం! ఈ వెబ్‌సైట్‌ను 3 సులభమైన దశల్లో వాడవచ్చు:',
    '1. **లాగిన్ / రిజిస్టర్**: **Farmer Section** ఎంచుకుని మీ మొబైల్ నంబర్ మరియు ఊరు వివరాలతో ఖాతా తెరవండి.',
    '2. **వెతకండి**: **Fertilizers (ఎరువులు)**, **Pesticides**, **Insecticides** విభాగాల్లో మీ దగ్గరలోని షాపుల ధరలు, బరువు మరియు స్టాక్ చూడండి.',
    '3. **ఫోన్ / డెలివరీ**: షాప్ యజమానికి నేరుగా ఫోన్ చేయండి లేదా డెలివరీ అభ్యర్థన పంపండి.',
  ].join('\n'),
  hi: [
    '**Farmer’s Connect** में आपका स्वागत है! इस वेबसाइट को 3 आसान चरणों में उपयोग करें:',
    '1. **लॉगिन / रजिस्टर**: **Farmer Section** चुनकर अपने मोबाइल नंबर और गाँव/शहर से खाता बनाएँ।',
    '2. **खोजें और तुलना करें**: **Fertilizers (खाद)**, **Pesticides**, या **Insecticides** चुनें और अपने नजदीकी दुकानों में कीमत, वजन और स्टॉक देखें।',
    '3. **कॉल या डिलीवरी**: किसी भी दुकान को सीधे कॉल करें या डिलीवरी के लिए संदेश भेजें।',
  ].join('\n'),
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

  const langName = language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'simple English';
  const systemInstruction = [
    "You are Kisan AI Guide, a patient, friendly assistant embedded inside the Farmer's Connect website.",
    'Your job is to instruct farmers and shop owners who may never have used a website before.',
    `Always reply in ${langName} using short, clear numbered steps (max 120 words) and exact button names from the UI.`,
    `Current user role: ${role || 'guest'}. Current view: ${currentView || 'portal'}.`,
    'Key UI features:',
    '- Auth screen: Farmer Section / Shop Owner Section tabs, Login / Register toggles, Mobile Phone (10-digit) or Email & Password, Forgot password?, Use GPS / Location presets.',
    '- Farmer Dashboard: Use My GPS / Change Area, Search bar, Delivery Available Only checkbox, Category cards (All Agri Inputs, Fertilizers, Pesticides, Insecticides), Nearby Shops vs Products List view, View Shop & Products modal (Call, Send Inquiry with Need Delivery).',
    '- Shop Owner Dashboard: Shop Profile tab (name, phone, WhatsApp, address, GPS, delivery notes, shop photos), Inventory tab (Scan Barcode, Add & Publish Product, + / - stock buttons), Farmer Inquiries tab.',
    '- Header/Footer: Queries & Feedback button for human support.',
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
