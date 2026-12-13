import React, { useEffect, useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import { apiFetch } from '../api';

const LANG_OPTIONS = [
  { code: 'en', label: 'English', speechLang: 'en-IN' },
  { code: 'te', label: 'తెలుగు', speechLang: 'te-IN' },
  { code: 'hi', label: 'हिन्दी', speechLang: 'hi-IN' },
];

const UI_TEXT = {
  en: {
    launcher: 'AI Website Guide',
    launcherSub: 'Step-by-step help',
    title: "Kisan AI Website Guide",
    subtitle: 'Simple instructions to use Farmer’s Connect',
    tabChat: 'Ask AI Guide',
    tabTour: 'Step-by-Step Tour',
    welcome:
      'Namaste! I am your AI Website Guide. Do not worry if this is your first time using a website — tap any question below or switch to **Step-by-Step Tour** and I will guide you.',
    placeholder: 'Ask how to register, search urea, check delivery...',
    listen: 'Listen',
    stop: 'Stop',
    micUnsupported: 'Voice typing works in Chrome/Edge browsers.',
    quickTitle: 'Tap a quick question:',
    stepOf: (cur, total) => `Step ${cur} of ${total}`,
    prev: 'Previous',
    next: 'Next Step',
    done: 'Got It!',
    modeBuiltIn: 'Instant Guide',
    modeGemini: 'Gemini AI',
  },
  te: {
    launcher: 'AI వెబ్‌సైట్ గైడ్',
    launcherSub: 'సులభమైన మార్గదర్శి',
    title: 'కిసాన్ AI వెబ్‌సైట్ గైడ్',
    subtitle: 'వెబ్‌సైట్ వాడటం ఎలాగో సులభంగా తెలుసుకోండి',
    tabChat: 'AI ని అడగండి',
    tabTour: 'దశల వారీ గైడ్',
    welcome:
      'నమస్కారం! నేను మీ AI వెబ్‌సైట్ గైడ్‌ని. మీరు మొదటిసారి వెబ్‌సైట్ వాడుతున్నా భయపడకండి — కింది ప్రశ్నల్లో ఒకదానిపై నొక్కండి లేదా **దశల వారీ గైడ్** చూడండి.',
    placeholder: 'రిజిస్టర్ ఎలా చేయాలి, యూరియా ఎలా వెతకాలి అని అడగండి...',
    listen: 'వినండి',
    stop: 'ఆపండి',
    micUnsupported: 'వాయిస్ టైపింగ్ Chrome/Edge బ్రౌజర్‌లలో పనిచేస్తుంది.',
    quickTitle: 'సులభమైన ప్రశ్నపై నొక్కండి:',
    stepOf: (cur, total) => `దశ ${cur} / ${total}`,
    prev: 'వెనుకకు',
    next: 'తదుపరి దశ',
    done: 'అర్థమైంది!',
    modeBuiltIn: 'తక్షణ గైడ్',
    modeGemini: 'Gemini AI',
  },
  hi: {
    launcher: 'AI वेबसाइट गाइड',
    launcherSub: 'आसान मार्गदर्शन',
    title: 'किसान AI वेबसाइट गाइड',
    subtitle: 'वेबसाइट चलाने के लिए सरल निर्देश',
    tabChat: 'AI से पूछें',
    tabTour: 'स्टेप-बाय-स्टेप गाइड',
    welcome:
      'नमस्ते! मैं आपका AI वेबसाइट गाइड हूँ। अगर आप पहली बार वेबसाइट चला रहे हैं तो चिंता न करें — नीचे किसी भी सवाल पर दबाएँ या **स्टेप-बाय-स्टेप गाइड** देखें।',
    placeholder: 'पूछें: खाता कैसे बनाएँ, खाद कैसे खोजें, डिलीवरी कैसे मँगाएँ...',
    listen: 'सुनें',
    stop: 'रोकें',
    micUnsupported: 'वॉइस टाइपिंग Chrome/Edge ब्राउज़र में काम करती है।',
    quickTitle: 'सीधे किसी सवाल पर दबाएँ:',
    stepOf: (cur, total) => `चरण ${cur} / ${total}`,
    prev: 'पिछला',
    next: 'अगला चरण',
    done: 'समझ गया!',
    modeBuiltIn: 'त्वरित गाइड',
    modeGemini: 'Gemini AI',
  },
};

const QUICK_PROMPTS = {
  guest: {
    en: [
      'How do I create a Farmer account?',
      'How do I sign in?',
      'I forgot my password',
      'What is this website for?',
    ],
    te: [
      'కొత్త రైతు ఖాతా ఎలా తెరవాలి?',
      'లాగిన్ ఎలా అవ్వాలి?',
      'పాస్‌వర్డ్ మర్చిపోయాను',
      'ఈ వెబ్‌సైట్ ఉపయోగం ఏమిటి?',
    ],
    hi: [
      'नया किसान खाता कैसे बनाएँ?',
      'लॉगिन कैसे करें?',
      'मैं पासवर्ड भूल गया हूँ',
      'यह वेबसाइट किस काम आती है?',
    ],
  },
  farmer: {
    en: [
      'How do I find nearby shops?',
      'How do I search fertilizers or pesticides?',
      'How do I use GPS location?',
      'How do I call a shop or request delivery?',
    ],
    te: [
      'దగ్గరలోని షాపులు ఎలా చూడాలి?',
      'ఎరువులు లేదా పురుగుమందులు ఎలా వెతకాలి?',
      'GPS లొకేషన్ ఎలా సెట్ చేయాలి?',
      'షాప్‌కు ఫోన్ లేదా డెలివరీ ఎలా అడగాలి?',
    ],
    hi: [
      'नजदीकी दुकानें कैसे खोजें?',
      'खाद या कीटनाशक कैसे खोजें?',
      'GPS लोकेशन कैसे सेट करें?',
      'दुकान को कॉल या डिलीवरी कैसे मँगाएँ?',
    ],
  },
  shop_owner: {
    en: [
      'How do I set up my shop profile?',
      'How do I scan barcode & add products?',
      'How do I update stock with + / -?',
      'How do I check farmer inquiries?',
    ],
    te: [
      'నా షాప్ ప్రొఫైల్ ఎలా సెట్ చేయాలి?',
      'బార్‌కోడ్ స్కాన్ చేసి ప్రొడక్ట్ ఎలా జోడించాలి?',
      '+ / - తో స్టాక్ ఎలా అప్‌డేట్ చేయాలి?',
      'రైతు అభ్యర్థనలు ఎలా చూడాలి?',
    ],
    hi: [
      'अपनी दुकान की प्रोफाइल कैसे बनाएँ?',
      'बारकोड स्कैन करके उत्पाद कैसे जोड़ें?',
      '+ / - से स्टॉक कैसे बदलें?',
      'किसानों की पूछताछ कैसे देखें?',
    ],
  },
};

const TOUR_STEPS = {
  guest: {
    en: [
      {
        title: 'Choose Farmer or Shop Owner',
        body: 'At the middle of the page, tap "Farmer Section" if you want to buy fertilizers, pesticides, or insecticides. Tap "Shop Owner Section" if you run an agri shop.',
      },
      {
        title: 'Create Account or Sign In',
        body: 'Tap "Register" for a new account, or keep "Login" selected if you already have one. Enter your 10-digit mobile number and password.',
      },
      {
        title: 'Pick Your Village or Town',
        body: 'When registering, tap "Use GPS" or pick your nearest town from the list so we can show shops closest to your farm.',
      },
      {
        title: 'Start Finding Nearby Shops',
        body: 'Once signed in, you can search products, compare net weight & prices, call shop owners, and ask for delivery!',
      },
    ],
    te: [
      {
        title: 'Farmer లేదా Shop Owner ఎంచుకోండి',
        body: 'మీరు ఎరువులు/మందులు కొనాలంటే "Farmer Section" నొక్కండి. మీకు షాప్ ఉంటే "Shop Owner Section" ఎంచుకోండి.',
      },
      {
        title: 'ఖాతా తెరవండి లేదా లాగిన్ అవ్వండి',
        body: 'కొత్త వారైతే "Register" నొక్కి పేరు, 10 అంకెల మొబైల్ నంబర్, పాస్‌వర్డ్ ఇవ్వండి. పాత వారైతే "Login" చేయండి.',
      },
      {
        title: 'మీ ఊరు / GPS ఎంచుకోండి',
        body: 'మీ దగ్గరలోని షాపులు ముందుగా కనిపించడానికి "Use GPS" నొక్కండి లేదా మీ పట్టణం ఎంచుకోండి.',
      },
      {
        title: 'షాపులు & మందులు చూడండి',
        body: 'లాగిన్ అయ్యాక ధర, బరువు, స్టాక్ చూసి షాప్‌కు నేరుగా ఫోన్ లేదా డెలివరీ అభ్యర్థన పంపవచ్చు.',
      },
    ],
    hi: [
      {
        title: 'Farmer या Shop Owner चुनें',
        body: 'खाद-दवाई खरीदने के लिए "Farmer Section" दबाएँ। अगर आपकी कृषि दुकान है तो "Shop Owner Section" चुनें।',
      },
      {
        title: 'खाता बनाएँ या लॉगिन करें',
        body: 'नए उपयोगकर्ता "Register" दबाकर नाम, 10 अंकों का मोबाइल नंबर और पासवर्ड भरें। पहले से खाता है तो "Login" करें।',
      },
      {
        title: 'अपना गाँव या शहर चुनें',
        body: '"Use GPS" दबाएँ या सूची से अपना नजदीकी शहर चुनें ताकि पास की दुकानें दिखें।',
      },
      {
        title: 'नजदीकी दुकानें और उत्पाद देखें',
        body: 'लॉगिन के बाद कीमत, वजन और स्टॉक देखकर सीधे दुकान को कॉल करें या डिलीवरी मांगें।',
      },
    ],
  },
  farmer: {
    en: [
      {
        title: 'Set Your Farm Location',
        body: 'Look at the top bar and tap "Use My GPS" or select your town in "Change Area...". Shops automatically sort from nearest km first.',
      },
      {
        title: 'Pick a Category or Search',
        body: 'Tap Fertilizers, Pesticides, or Insecticides — or type a product name like Urea or DAP in the search box and tap "Search Shops".',
      },
      {
        title: 'Compare Shops & Products',
        body: 'Switch between "Nearby Shops" and "Products List" to check price (₹), net weight (kg/L), and live stock left.',
      },
      {
        title: 'Call Shop or Request Delivery',
        body: 'Tap "View Shop & Products" or any product card to call the shop owner directly or send an inquiry with "Need Delivery" checked.',
      },
    ],
    te: [
      {
        title: 'మీ లొకేషన్ సెట్ చేయండి',
        body: 'పైభాగంలో "Use My GPS" నొక్కండి లేదా "Change Area..." నుండి మీ పట్టణం ఎంచుకోండి. దగ్గర ఉన్న షాపులు ముందు కనిపిస్తాయి.',
      },
      {
        title: 'విభాగం ఎంచుకోండి లేదా వెతకండి',
        body: 'Fertilizers, Pesticides, Insecticides కార్డులపై నొక్కండి లేదా సెర్చ్ బాక్స్‌లో Urea, DAP వంటి పేరు టైప్ చేయండి.',
      },
      {
        title: 'ధర, బరువు, స్టాక్ పోల్చి చూడండి',
        body: '"Nearby Shops" మరియు "Products List" మధ్య మారి ధర (₹), బరువు మరియు స్టాక్ వివరాలు చూడండి.',
      },
      {
        title: 'ఫోన్ చేయండి లేదా డెలివరీ అడగండి',
        body: 'షాప్ కార్డు తెరిచి ఫోన్ నంబర్‌కు కాల్ చేయండి లేదా "Need Delivery" టిక్ చేసి మెసేజ్ పంపండి.',
      },
    ],
    hi: [
      {
        title: 'अपने खेत की लोकेशन सेट करें',
        body: 'ऊपर "Use My GPS" दबाएँ या "Change Area..." से अपना शहर चुनें। सबसे पास की दुकानें ऊपर दिखेंगी।',
      },
      {
        title: 'श्रेणी चुनें या खोजें',
        body: 'Fertilizers, Pesticides, या Insecticides दबाएँ, या सर्च बॉक्स में Urea, DAP जैसा नाम लिखकर "Search Shops" दबाएँ।',
      },
      {
        title: 'कीमत, वजन और स्टॉक जांचें',
        body: '"Nearby Shops" और "Products List" बदलकर कीमत (₹), नेट वजन और बचा हुआ स्टॉक देखें।',
      },
      {
        title: 'कॉल करें या डिलीवरी मांगें',
        body: 'किसी दुकान या उत्पाद को खोलकर सीधे कॉल करें या "Need Delivery" चुनकर पूछताछ भेजें।',
      },
    ],
  },
  shop_owner: {
    en: [
      {
        title: 'Complete Your Shop Profile',
        body: 'Open the "Shop Profile" tab, enter your shop name, phone, WhatsApp, address, delivery info, and upload 1–2 shop photos.',
      },
      {
        title: 'Add Products with Barcode or Form',
        body: 'In the "Inventory" tab, tap "Scan Barcode" with your camera or enter product details manually, then tap "Add & Publish Product".',
      },
      {
        title: 'Update Stock Anytime',
        body: 'Use the + and − buttons on each product card whenever bags or bottles are sold or restocked.',
      },
      {
        title: 'Respond to Farmer Inquiries',
        body: 'Open "Farmer Inquiries" to see farmers asking for stock or delivery and call them directly.',
      },
    ],
    te: [
      {
        title: 'షాప్ ప్రొఫైల్ పూర్తి చేయండి',
        body: '"Shop Profile" ట్యాబ్‌లో షాప్ పేరు, ఫోన్, వాట్సాప్, అడ్రస్, డెలివరీ వివరాలు మరియు షాప్ ఫోటోలు అప్‌లోడ్ చేయండి.',
      },
      {
        title: 'ప్రొడక్ట్స్ జోడించండి',
        body: '"Inventory" ట్యాబ్‌లో "Scan Barcode" లేదా మాన్యువల్ ఫారమ్ ద్వారా ఉత్పత్తులను పబ్లిష్ చేయండి.',
      },
      {
        title: 'స్టాక్ అప్‌డేట్ చేయండి',
        body: 'ప్రతి ప్రొడక్ట్ కార్డు పై ఉన్న + మరియు − బటన్లతో స్టాక్ వెంటనే మార్చవచ్చు.',
      },
      {
        title: 'రైతుల అభ్యర్థనలు చూడండి',
        body: '"Farmer Inquiries" ట్యాబ్‌లో రైతులు పంపిన సందేశాలు చూసి ఫోన్ ద్వారా మాట్లాడండి.',
      },
    ],
    hi: [
      {
        title: 'दुकान प्रोफाइल पूरा करें',
        body: '"Shop Profile" टैब में दुकान का नाम, फोन, व्हाट्सऐप, पता, डिलीवरी जानकारी और दुकान की फोटो जोड़ें।',
      },
      {
        title: 'बारकोड या फॉर्म से उत्पाद जोड़ें',
        body: '"Inventory" टैब में "Scan Barcode" या फॉर्म से उत्पाद भरें और "Add & Publish Product" दबाएँ।',
      },
      {
        title: 'स्टॉक तुरंत अपडेट करें',
        body: 'हर उत्पाद कार्ड पर + और − बटन से स्टॉक कम या ज्यादा करें।',
      },
      {
        title: 'किसानों की पूछताछ देखें',
        body: '"Farmer Inquiries" टैब खोलकर किसानों के संदेश देखें और उन्हें कॉल करें।',
      },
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
  const roleKey = user?.role === 'shop_owner' ? 'shop_owner' : user ? 'farmer' : 'guest';
  const [language, setLanguage] = useState('en');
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

  const ui = UI_TEXT[language] || UI_TEXT.en;
  const quickPrompts = (QUICK_PROMPTS[roleKey] && QUICK_PROMPTS[roleKey][language]) || QUICK_PROMPTS.guest.en;
  const tourSteps = (TOUR_STEPS[roleKey] && TOUR_STEPS[roleKey][language]) || TOUR_STEPS.guest.en;

  useEffect(() => {
    setMessages([
      {
        id: `welcome-${language}-${roleKey}`,
        sender: 'bot',
        text: ui.welcome,
        mode: 'built-in',
      },
    ]);
    setTourStep(0);
  }, [language, roleKey]);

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

  const speechLang = useMemo(
    () => LANG_OPTIONS.find((l) => l.code === language)?.speechLang || 'en-IN',
    [language]
  );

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
    utter.lang = speechLang;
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
      setMicNote(ui.micUnsupported);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = speechLang;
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
          language,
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
          text: ui.welcome,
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
      {/* Floating Launcher Button */}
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
            <span className="block text-xs font-extrabold leading-tight">{ui.launcher}</span>
            <span className="block text-[10px] text-emerald-100">{ui.launcherSub}</span>
          </span>
        </button>
      )}

      {/* Drawer / Modal */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={ui.title}
          className="fixed bottom-20 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] max-w-md rounded-3xl bg-white border border-emerald-200 shadow-2xl overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-800 to-green-900 px-4 py-3.5 text-white flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 shrink-0">
                <Bot className="h-5 w-5 text-amber-200" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  {ui.title}
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                </h3>
                <p className="text-[11px] text-emerald-100">{ui.subtitle}</p>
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

          {/* Language & Mode Bar */}
          <div className="bg-emerald-50/80 border-b border-emerald-100 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setLanguage(opt.code);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    language === opt.code
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white text-stone-700 border border-stone-200 hover:border-emerald-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex rounded-lg bg-white border border-stone-200 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeTab === 'chat' ? 'bg-emerald-700 text-white' : 'text-stone-600'
                }`}
              >
                <MessageCircle className="h-3 w-3" />
                {ui.tabChat}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tour')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeTab === 'tour' ? 'bg-emerald-700 text-white' : 'text-stone-600'
                }`}
              >
                <Compass className="h-3 w-3" />
                {ui.tabTour}
              </button>
            </div>
          </div>

          {/* Body */}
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
                              {msg.mode === 'gemini' ? ui.modeGemini : ui.modeBuiltIn}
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
                                    {ui.stop}
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3 w-3" />
                                    {ui.listen}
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
                      Thinking...
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Quick Tap Prompts */}
              <div className="border-t border-stone-200 bg-white px-3 py-2 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {ui.quickTitle}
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

              {/* Input Row */}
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
                    placeholder={ui.placeholder}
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
            /* Step-by-Step Visual Tour Tab */
            <div className="p-4 bg-[#f7faf5] space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                <span>{ui.stepOf(tourStep + 1, tourSteps.length)}</span>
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
                        {ui.stop}
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        {ui.listen}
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
                  {ui.prev}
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
                    {ui.next}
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
                    {ui.done}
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
