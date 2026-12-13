import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  X,
  Send,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Compass,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Languages,
} from 'lucide-react';
import { apiFetch } from '../api';
import { INDIAN_LANGUAGES, useLanguage } from '../i18n';

const TOUR_STEPS = {
  guest: {
    en: [
      {
        title: 'Choose Farmer or Shop Owner',
        body: 'Tap "Farmer Section" if you want to buy fertilizers, pesticides, or insecticides. Tap "Shop Owner Section" if you own an agri shop.',
      },
      {
        title: 'Create Account or Sign In',
        body: 'Tap "Register" for a new account, or keep "Login" selected if you already have one. Enter your 10-digit mobile number and password.',
      },
      {
        title: 'Pick Your Village or Town',
        body: 'When registering, tap "Use GPS Location" or pick your nearest town from the list so we can show shops closest to your farm.',
      },
      {
        title: 'Start Finding Nearby Shops',
        body: 'Once signed in, search products, compare net weight & prices, call shop owners, and ask for delivery!',
      },
    ],
    hi: [
      {
        title: 'किसान या दुकान मालिक चुनें',
        body: 'खाद-दवाई खरीदने के लिए "किसान विभाग" दबाएँ। अगर आपकी कृषि दुकान है तो "दुकान मालिक विभाग" चुनें।',
      },
      {
        title: 'खाता बनाएँ या लॉगिन करें',
        body: 'नए उपयोगकर्ता "रजिस्टर" दबाकर नाम, 10 अंकों का मोबाइल नंबर और पासवर्ड भरें। पहले से खाता है तो "लॉगिन" करें।',
      },
      {
        title: 'अपना गाँव या शहर चुनें',
        body: '"GPS लोकेशन चुनें" दबाएँ या सूची से अपना नजदीकी शहर चुनें ताकि पास की दुकानें दिखें।',
      },
      {
        title: 'नजदीकी दुकानें और उत्पाद देखें',
        body: 'लॉगिन के बाद कीमत, वजन और स्टॉक देखकर सीधे दुकान को कॉल करें या डिलीवरी मांगें।',
      },
    ],
    te: [
      {
        title: 'రైతు లేదా షాప్ యజమాని ఎంచుకోండి',
        body: 'ఎరువులు/మందులు కొనాలంటే "రైతు విభాగం" నొక్కండి. మీకు షాప్ ఉంటే "షాప్ యజమాని విభాగం" ఎంచుకోండి.',
      },
      {
        title: 'ఖాతా తెరవండి లేదా లాగిన్ అవ్వండి',
        body: 'కొత్త వారైతే "రిజిస్టర్" నొక్కి పేరు, 10 అంకెల మొబైల్ నంబర్, పాస్‌వర్డ్ ఇవ్వండి.',
      },
      {
        title: 'మీ ఊరు / GPS ఎంచుకోండి',
        body: 'దగ్గరలోని షాపులు ముందుగా కనిపించడానికి "GPS లొకేషన్ వాడండి" నొక్కండి లేదా పట్టణం ఎంచుకోండి.',
      },
      {
        title: 'షాపులు & మందులు చూడండి',
        body: 'లాగిన్ అయ్యాక ధర, బరువు, స్టాక్ చూసి షాప్‌కు ఫోన్ లేదా డెలివరీ అభ్యర్థన పంపండి.',
      },
    ],
    ta: [
      { title: 'விவசாயி அல்லது கடை பிரிவைத் தேர்ந்தெடுக்கவும்', body: 'வாங்குவதற்கு "விவசாயி பிரிவு" அல்லது கடைக்கு "கடை உரிமையாளர் பிரிவு" தட்டவும்.' },
      { title: 'பதிவு அல்லது உள்நுழைவு', body: 'புதிய கணக்கிற்கு "பதிவு" தட்டி மொபைல் எண் மற்றும் கடவுச்சொல் உள்ளிடவும்.' },
      { title: 'உங்கள் ஊரைத் தேர்ந்தெடுக்கவும்', body: 'அருகிலுள்ள கடைகளைக் காண "GPS இருப்பிடம் பயன்படுத்து" அழுத்தவும்.' },
      { title: 'கடைகளை அழைக்கவும்', body: 'விலை, எடை மற்றும் இருப்பைச் சரிபார்த்து நேரடியாக அழைக்கவும்.' },
    ],
    kn: [
      { title: 'ರೈತ ಅಥವಾ ಅಂಗಡಿ ವಿಭಾಗ ಆಯ್ಕೆ ಮಾಡಿ', body: 'ಖರೀದಿಸಲು "ರೈತ ವಿಭಾಗ" ಅಥವಾ ಅಂಗಡಿಗೆ "ಅಂಗಡಿ ಮಾಲೀಕರ ವಿಭಾಗ" ಒತ್ತಿರಿ.' },
      { title: 'ನೋಂದಣಿ ಅಥವಾ ಲಾಗಿನ್', body: 'ಹೊಸ ಖಾತೆಗೆ "ನೋಂದಣಿ" ಒತ್ತಿ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪಾಸ್‌వర్ಡ್ ನೀಡಿ.' },
      { title: 'ನಿಮ್ಮ ಸ್ಥಳ ಆಯ್ಕೆ ಮಾಡಿ', body: 'ಹತ್ತಿರದ ಅಂಗಡಿಗಳನ್ನು ನೋಡಲು "GPS ಸ್ಥಳ ಬಳಸಿ" ಒತ್ತಿರಿ.' },
      { title: 'ಅಂಗಡಿಗಳಿಗೆ ಕರೆ ಮಾಡಿ', body: 'ಬೆಲೆ, ತೂಕ ಮತ್ತು ಸ್ಟಾಕ್ ನೋಡಿ ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ.' },
    ],
    ml: [
      { title: 'കർഷകൻ അല്ലെങ്കിൽ കടയുടമ തിരഞ്ഞെടുക്കുക', body: 'വാങ്ങാൻ "കർഷക വിഭാഗം" അല്ലെങ്കിൽ കടയ്ക്കായി "കടയുടമ വിഭാഗം" അമർത്തുക.' },
      { title: 'രജിസ്റ്റർ അല്ലെങ്കിൽ ലോഗിൻ', body: 'പുതിയ അക്കൗണ്ടിനായി "രജിസ്റ്റർ" അമർത്തി മൊബൈൽ നമ്പറും പാസ്‌വേഡും നൽകുക.' },
      { title: 'ലൊക്കേഷൻ തിരഞ്ഞെടുക്കുക', body: 'അടുത്തുള്ള കടകൾ കാണാൻ "GPS ലൊക്കേഷൻ" അമർത്തുക.' },
      { title: 'കടകളെ വിളിക്കുക', body: 'വിലയും തൂക്കവും സ്റ്റോക്കും പരിശോധിച്ച് നേരിട്ട് വിളിക്കുക.' },
    ],
    mr: [
      { title: 'शेतकरी किंवा दुकान विभाग निवडा', body: 'खरेदीसाठी "शेतकरी विभाग" किंवा दुकानासाठी "दुकान मालक विभाग" निवडा.' },
      { title: 'नोंदणी किंवा लॉगिन करा', body: 'नवीन खात्यासाठी "नोंदणी" दाबून मोबाईल नंबर आणि पासवर्ड भरा.' },
      { title: 'तुमचे गाव / GPS निवडा', body: 'जवळची दुकाने पाहण्यासाठी "GPS लोकेशन वापरा" दाबा.' },
      { title: 'दुकानांना कॉल करा', body: 'दर, वजन आणि स्टॉक पाहून थेट कॉल किंवा डिलिव्हरी विचारा.' },
    ],
    gu: [
      { title: 'ખેડૂત અથવા દુકાન વિભાગ પસંદ કરો', body: 'ખરીદી માટે "ખેડૂત વિભાગ" અથવા દુકાન માટે "દુકાન માલિક વિભાગ" દબાવો.' },
      { title: 'નોંધણી અથવા લોગિન કરો', body: 'નવા ખાતા માટે "નોંધણી" દબાવી મોબાઇલ નંબર અને પાસવર્ડ લખો.' },
      { title: 'તમારું ગામ / GPS પસંદ કરો', body: 'નજીકની દુકાનો જોવા "GPS લોકેશન વાપરો" દબાવો.' },
      { title: 'દુકાનોને કોલ કરો', body: 'ભાવ, વજન અને સ્ટોક જોઈ સીધો કોલ કરો.' },
    ],
    bn: [
      { title: 'কৃষক বা দোকান বিভাগ বেছে নিন', body: 'কেনার জন্য "কৃষক বিভাগ" বা দোকানের জন্য "দোকান মালিক বিভাগ" চাপুন।' },
      { title: 'রেজিস্টার বা লগইন করুন', body: 'নতুন অ্যাকাউন্টের জন্য "রেজিস্টার" চেপে মোবাইল নম্বর ও পাসওয়ার্ড দিন।' },
      { title: 'আপনার গ্রাম / GPS বেছে নিন', body: 'কাছাকাছি দোকান দেখতে "GPS লোকেশন ব্যবহার করুন" চাপুন।' },
      { title: 'দোকানে কল করুন', body: 'দাম, ওজন এবং স্টক দেখে সরাসরি কল করুন।' },
    ],
    pa: [
      { title: 'ਕਿਸਾਨ ਜਾਂ ਦੁਕਾਨ ਭਾਗ ਚੁਣੋ', body: 'ਖਰੀਦਣ ਲਈ "ਕਿਸਾਨ ਭਾਗ" ਜਾਂ ਦੁਕਾਨ ਲਈ "ਦੁਕਾਨ ਮਾਲਕ ਭਾਗ" ਦਬਾਓ।' },
      { title: 'ਰਜਿਸਟਰ ਜਾਂ ਲੌਗਇਨ ਕਰੋ', body: 'ਨਵੇਂ ਖਾਤੇ ਲਈ "ਰਜਿਸਟਰ" ਦਬਾ ਕੇ ਮੋਬਾਈਲ ਨੰਬਰ ਅਤੇ ਪਾਸਵਰਡ ਭਰੋ।' },
      { title: 'ਆਪਣਾ ਪਿੰਡ / GPS ਚੁਣੋ', body: 'ਨੇੜਲੀਆਂ ਦੁਕਾਨਾਂ ਦੇਖਣ ਲਈ "GPS ਲੋਕੇਸ਼ਨ ਵਰਤੋ" ਦਬਾਓ।' },
      { title: 'ਦੁਕਾਨਾਂ ਨੂੰ ਕਾਲ ਕਰੋ', body: 'ਕੀਮਤ, ਵਜ਼ਨ ਅਤੇ ਸਟਾਕ ਦੇਖ ਕੇ ਸਿੱਧਾ ਕਾਲ ਕਰੋ।' },
    ],
    or: [
      { title: 'ଚାଷୀ କିମ୍ବା ଦୋକାନ ବିଭାଗ ବାଛନ୍ତୁ', body: 'କିଣିବା ପାଇଁ "ଚାଷୀ ବିଭାଗ" କିମ୍ବା ଦୋକାନ ପାଇଁ "ଦୋକାନ ମାଲିକ ବିଭାଗ" ଦବାନ୍ତୁ।' },
      { title: 'ରେଜିଷ୍ଟର୍ କିମ୍ବା ଲଗ୍ଇନ୍ କରନ୍ତୁ', body: 'ନୂଆ ଆକାଉଣ୍ଟ୍ ପାଇଁ "ରେଜିଷ୍ଟର୍" ଦବାଇ ମୋବାଇଲ୍ ନମ୍ବର ଓ ପାସୱାର୍ଡ ଦିଅନ୍ତୁ।' },
      { title: 'ଆପଣଙ୍କ ଗାଁ / GPS ବାଛନ୍ତୁ', body: 'ନିକଟସ୍ଥ ଦୋକାନ ଦେଖିବା ପାଇଁ "GPS ସ୍ଥାନ" ଦବାନ୍ତୁ।' },
      { title: 'ଦୋକାନକୁ କଲ୍ କରନ୍ତୁ', body: 'ଦାମ, ଓଜନ ଏବଂ ଷ୍ଟକ୍ ଦେଖି ସିଧାସଳଖ କଲ୍ କରନ୍ତୁ।' },
    ],
    as: [
      { title: 'কৃষক বা দোকান শাখা বাছনি কৰক', body: 'কিনিবলৈ "কৃষক শাখা" বা দোকানৰ বাবে "দোকান শাখা" টিপক।' },
      { title: 'ৰেজিষ্টাৰ বা লগইন কৰক', body: 'নতুন একাউণ্টৰ বাবে "ৰেজিষ্টাৰ" টিপি মবাইল নম্বৰ আৰু পাছৱৰ্ড দিয়ক।' },
      { title: 'আপোনাৰ গাঁও / GPS বাছক', body: 'ওচৰৰ দোকান চাবলৈ "GPS লোকেশ্যন" টিপক।' },
      { title: 'দোকানলৈ কল কৰক', body: 'দাম, ওজন আৰু ষ্টক চাই পোনপটীয়াকৈ কল কৰক।' },
    ],
    ur: [
      { title: 'کسان یا دکاندار سیکشن منتخب کریں', body: 'خریداری کے لیے "کسان سیکشن" یا دکان کے لیے "دکاندار سیکشن" دبائیں۔' },
      { title: 'رجسٹر یا لاگ ان کریں', body: 'نئے اکاؤنٹ کے لیے "رجسٹر" دبا کر موبائل نمبر اور پاس ورڈ ڈالیں۔' },
      { title: 'اپنا گاؤں / GPS منتخب کریں', body: 'قریبی دکانیں دیکھنے کے لیے "GPS لوکیشن استعمال کریں" دبائیں۔' },
      { title: 'دکان کو کال کریں', body: 'قیمت، وزن اور اسٹاک دیکھ کر براہ راست کال کریں۔' },
    ],
  },
  farmer: {
    en: [
      { title: 'Set Your Farm Location', body: 'Tap "Use My GPS" or select your town in "Change Area...". Shops sort nearest km first.' },
      { title: 'Pick a Category or Search', body: 'Tap Fertilizers, Pesticides, or Insecticides — or search Urea/DAP and tap "Search Shops".' },
      { title: 'Compare Shops & Products', body: 'Switch between "Nearby Shops" and "Products List" to check price (₹), net weight (kg/L), and live stock.' },
      { title: 'Call Shop or Request Delivery', body: 'Open any shop or product card to call directly or send an inquiry with "Need Delivery" checked.' },
    ],
    hi: [
      { title: 'अपने खेत की लोकेशन सेट करें', body: 'ऊपर "मेरा GPS उपयोग करें" दबाएँ या "क्षेत्र बदलें..." से अपना शहर चुनें।' },
      { title: 'श्रेणी चुनें या खोजें', body: 'खाद या कीटनाशक चुनें, या सर्च बॉक्स में Urea/DAP लिखकर "दुकानें खोजें" दबाएँ।' },
      { title: 'कीमत, वजन और स्टॉक जांचें', body: '"नजदीकी दुकानें" और "उत्पाद सूची" में कीमत (₹), वजन और स्टॉक देखें।' },
      { title: 'कॉल करें या डिलीवरी मांगें', body: 'दुकान खोलकर सीधे कॉल करें या डिलीवरी के लिए संदेश भेजें।' },
    ],
    te: [
      { title: 'మీ లొకేషన్ సెట్ చేయండి', body: '"నా GPS వాడండి" నొక్కండి లేదా "ప్రాంతం మార్చండి..." నుండి పట్టణం ఎంచుకోండి.' },
      { title: 'విభాగం ఎంచుకోండి లేదా వెతకండి', body: 'ఎరువులు/పురుగుమందులు కార్డు నొక్కండి లేదా Urea, DAP వెతకండి.' },
      { title: 'ధర, బరువు, స్టాక్ పోల్చి చూడండి', body: '"దగ్గరలోని షాపులు" మరియు "ఉత్పత్తుల జాబితా" లో ధర & బరువు చూడండి.' },
      { title: 'ఫోన్ చేయండి లేదా డెలివరీ అడగండి', body: 'షాప్ తెరిచి ఫోన్ చేయండి లేదా డెలివరీ మెసేజ్ పంపండి.' },
    ],
  },
  shop_owner: {
    en: [
      { title: 'Complete Your Shop Profile', body: 'Open "Shop Profile & Photos" tab, add shop name, phone, WhatsApp, address, delivery info, and 1–2 shop photos.' },
      { title: 'Add Products with Barcode or Form', body: 'In "Products & Barcode", tap "Scan Barcode" or enter details manually and publish live.' },
      { title: 'Update Stock Anytime', body: 'Use + and − buttons on any product card whenever bags or bottles are sold or restocked.' },
      { title: 'Respond to Farmer Inquiries', body: 'Open "Farmer Inquiries" to view farmer requests and call them directly.' },
    ],
    hi: [
      { title: 'दुकान प्रोफाइल पूरा करें', body: '"दुकान प्रोफाइल और फोटो" में नाम, फोन, पता, डिलीवरी व फोटो सेव करें।' },
      { title: 'बारकोड या फॉर्म से उत्पाद जोड़ें', body: '"उत्पाद और बारकोड" में Scan Barcode से उत्पाद पब्लिश करें।' },
      { title: 'स्टॉक तुरंत अपडेट करें', body: '+ और − बटन से स्टॉक कम या ज्यादा करें।' },
      { title: 'किसानों की पूछताछ देखें', body: '"किसानों की पूछताछ" टैब में किसानों के संदेश देखें।' },
    ],
  },
};

function renderSimpleBold(text) {
  const lines = String(text || '').split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, i) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={i} className="font-bold text-stone-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          )
        )}
      </p>
    );
  });
}

export default function AIGuideWidget({ user, isOpen, onToggle }) {
  const { lang, setLang, t, langMeta } = useLanguage();
  const roleKey = user?.role === 'shop_owner' ? 'shop_owner' : user ? 'farmer' : 'guest';

  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'tour'
  const [tourStep, setTourStep] = useState(0);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [messages, setMessages] = useState([]);

  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  const quickPrompts =
    roleKey === 'shop_owner'
      ? [t('qShop1'), t('qShop2'), t('qShop3'), t('qShop4')]
      : roleKey === 'farmer'
        ? [t('qFarmer1'), t('qFarmer2'), t('qFarmer3'), t('qFarmer4')]
        : [t('qGuest1'), t('qGuest2'), t('qGuest3'), t('qGuest4')];

  const tourSteps = (TOUR_STEPS[roleKey] && (TOUR_STEPS[roleKey][lang] || TOUR_STEPS[roleKey].en)) || TOUR_STEPS.guest.en;

  useEffect(() => {
    setMessages([
      {
        id: `welcome-${lang}-${roleKey}`,
        sender: 'bot',
        text: t('aiWelcome'),
        mode: 'built-in',
      },
    ]);
    setTourStep(0);
  }, [lang, roleKey]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  function stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }

  function speakText(id, rawText) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      stopSpeaking();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = String(rawText || '').replace(/\*\*/g, '');
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = langMeta.speechLang || 'en-IN';
    utter.rate = 0.95;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  }

  function toggleVoiceInput() {
    setMicNote('');
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      setMicNote(t('aiMicUnsupported'));
      return;
    }
    const rec = new SpeechRec();
    rec.lang = langMeta.speechLang || 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        askGuide(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function askGuide(questionText) {
    const trimmed = String(questionText || '').trim();
    if (!trimmed || sending) return;

    const userMsg = { id: `u-${Date.now()}`, sender: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await apiFetch('/api/ai-guide', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          language: lang,
          role: roleKey,
          currentView: roleKey === 'guest' ? 'auth' : roleKey,
          history: nextHistory.slice(-6),
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: res.reply,
          mode: res.mode || 'built-in',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: t('aiWelcome'),
          mode: 'built-in',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    askGuide(input);
  }

  const currentStepObj = tourSteps[tourStep] || tourSteps[0];

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          aria-label="Open AI Website Guide"
          className="fixed bottom-20 right-4 sm:right-5 z-40 flex items-center gap-3 rounded-full bg-gradient-to-r from-emerald-700 to-green-800 px-4 py-3 text-white shadow-xl border-2 border-emerald-300/60 hover:scale-[1.03] active:scale-[0.98] transition cursor-pointer"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
            <Bot className="h-5 w-5" />
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-300 animate-pulse" />
          </span>
          <span className="text-left pr-1">
            <span className="block text-xs font-extrabold leading-tight">{t('aiLauncher')}</span>
            <span className="block text-[10px] text-emerald-100">{t('aiLauncherSub')}</span>
          </span>
        </button>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-label={t('aiTitle')}
          className="fixed bottom-20 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] max-w-md rounded-3xl bg-white border border-emerald-200 shadow-2xl overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
        >
          <div className="bg-gradient-to-r from-emerald-800 to-green-900 px-4 py-3.5 text-white flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 shrink-0">
                <Bot className="h-5 w-5 text-amber-200" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  {t('aiTitle')}
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                </h3>
                <p className="text-[11px] text-emerald-100">{t('aiSubtitle')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onToggle(false);
              }}
              aria-label="Close AI Website Guide"
              className="rounded-xl p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="bg-emerald-50/80 border-b border-emerald-100 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-900">
              <Languages className="h-3.5 w-3.5 text-emerald-700" />
              <select
                aria-label="Select AI Guide language"
                value={lang}
                onChange={(e) => {
                  stopSpeaking();
                  setLang(e.target.value);
                }}
                className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-800 focus:border-emerald-600 focus:outline-none"
              >
                {INDIAN_LANGUAGES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel} ({opt.englishLabel})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex rounded-lg bg-white border border-stone-200 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeTab === 'chat' ? 'bg-emerald-700 text-white' : 'text-stone-600'
                }`}
              >
                <MessageCircle className="h-3 w-3" />
                {t('aiTabChat')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tour')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeTab === 'tour' ? 'bg-emerald-700 text-white' : 'text-stone-600'
                }`}
              >
                <Compass className="h-3 w-3" />
                {t('aiTabTour')}
              </button>
            </div>
          </div>

          {activeTab === 'chat' ? (
            <>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f7faf5]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                        msg.sender === 'user'
                          ? 'bg-emerald-700 text-white rounded-br-sm'
                          : 'bg-white border border-stone-200 text-stone-700 rounded-bl-sm'
                      }`}
                    >
                      {msg.sender === 'user' ? (
                        <p>{msg.text}</p>
                      ) : (
                        <>
                          <div>{renderSimpleBold(msg.text)}</div>
                          <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-emerald-700">
                              {msg.mode === 'gemini' ? t('aiModeGemini') : t('aiModeBuiltIn')}
                            </span>
                            {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                              <button
                                type="button"
                                onClick={() => speakText(msg.id, msg.text)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                              >
                                {speakingId === msg.id ? (
                                  <>
                                    <VolumeX className="h-3 w-3" />
                                    {t('aiStop')}
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3 w-3" />
                                    {t('aiListen')}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl bg-white border border-stone-200 px-3.5 py-2 text-xs text-stone-500">
                      {t('aiThinking')}
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="border-t border-stone-200 bg-white px-3 py-2 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {t('aiQuickTitle')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => askGuide(q)}
                      disabled={sending}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 text-left transition"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="border-t border-stone-200 bg-white p-2.5 space-y-1">
                {micNote && <p className="text-[10px] text-amber-700 px-1">{micNote}</p>}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    title="Speak your question"
                    className={`rounded-xl p-2 border transition ${
                      listening
                        ? 'bg-red-50 border-red-300 text-red-600 animate-pulse'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={t('aiPlaceholder')}
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    aria-label="Send question"
                    className="rounded-xl bg-emerald-700 p-2 text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="p-4 bg-[#f7faf5] space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                <span>
                  {t('aiStep')} {tourStep + 1} {t('aiOf')} {tourSteps.length}
                </span>
                <div className="flex gap-1">
                  {tourSteps.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setTourStep(idx);
                      }}
                      aria-label={`Step ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === tourStep ? 'w-6 bg-emerald-700' : 'w-2 bg-emerald-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-white text-sm font-extrabold shrink-0">
                    {tourStep + 1}
                  </span>
                  <h4 className="text-sm font-extrabold text-stone-900">{currentStepObj.title}</h4>
                </div>
                <p className="text-xs leading-relaxed text-stone-700">{currentStepObj.body}</p>

                {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={() =>
                      speakText(`tour-${tourStep}`, `${currentStepObj.title}. ${currentStepObj.body}`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    {speakingId === `tour-${tourStep}` ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5" />
                        {t('aiStop')}
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        {t('aiListen')}
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={tourStep === 0}
                  onClick={() => {
                    stopSpeaking();
                    setTourStep((s) => Math.max(0, s - 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t('aiPrev')}
                </button>

                {tourStep < tourSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setTourStep((s) => Math.min(tourSteps.length - 1, s + 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    {t('aiNext')}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      onToggle(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {t('aiDone')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
