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
      { title: 'Set Your Farm Location', body: 'Tap "Use My GPS" or pick your town in "Change Area...". Shops sort nearest km first.' },
      { title: 'Open Any Dedicated Category Page', body: 'From the Farmer Hub, tap Nearby Shops, Fertilizers, Pesticides, Insecticides, or Compare All Agri Inputs to open its own page.' },
      { title: 'Inspect Photos, Video & Shop Details', body: 'Save favorite shops (★), open Full Shop Details, watch product demo videos, compare net weight/price, and Call, WhatsApp, or Place Order.' },
      { title: 'Buy or Sell Farming Equipment & Livestock', body: 'Open "Products for Farming" to browse or list 1st & 2nd hand Tractors, Water Pumps, Pipes, Cows, Buffaloes & Bull Carts with photos & videos.' },
      { title: 'Sell Crop Yield Directly to Merchants', body: 'Open "Sell Crop Yield", pick from 13 Indian crop categories & varieties, upload sample photos & video, and accept Buyer Offers.' },
      { title: 'Track Orders & Enable Live Alerts', body: 'Open "My Orders & Shop Responses" and tap Alerts → Turn On so you never miss a shop reply or buyer offer.' },
    ],
    hi: [
      { title: 'अपने खेत की लोकेशन सेट करें', body: 'ऊपर "मेरा GPS उपयोग करें" दबाएँ या "क्षेत्र बदलें..." से अपना शहर चुनें।' },
      { title: 'अलग-अलग कैटेगरी पेज खोलें', body: 'किसान होम हब से Nearby Shops, Fertilizers, Pesticides या Insecticides दबाकर उसका अलग पेज खोलें।' },
      { title: 'फोटो, वीडियो और शॉप विवरण देखें', body: 'पसंदीदा दुकान ★ सेव करें, उत्पाद फोटो/वीडियो देखें और Call, WhatsApp या ऑर्डर भेजें।' },
      { title: 'ट्रैक्टर, पंप, पाइप व पशु खरीदें/बेचें', body: '"Products for Farming" में नए व पुराने कृषि उत्पाद फोटो और वीडियो के साथ खरीदें या बेचें।' },
      { title: 'सीधे व्यापारियों को फसल बेचें', body: '"Sell Crop Yield" में 13 फसल श्रेणियों से फसल चुनकर फोटो व वीडियो के साथ व्यापारियों से ऑफर पाएं।' },
      { title: 'ऑर्डर ट्रैक करें और अलर्ट चालू करें', body: '"My Orders" में दुकान का जवाब देखें और Alerts से लाइव पॉप-अप नोटिफिकेशन चालू करें।' },
    ],
    te: [
      { title: 'మీ లొకేషన్ సెట్ చేయండి', body: '"నా GPS వాడండి" నొక్కండి లేదా "ప్రాంతం మార్చండి..." నుండి పట్టణం ఎంచుకోండి.' },
      { title: 'ప్రత్యేక కేటగిరీ పేజీలు తెరవండి', body: 'రైతు హబ్‌లో Nearby Shops, Fertilizers, Pesticides లేదా Insecticides నొక్కి ప్రత్యేక పేజీ తెరవండి.' },
      { title: 'ఫోటోలు, వీడియో & షాప్ వివరాలు చూడండి', body: 'ఇష్టమైన షాప్ ★ సేవ్ చేయండి, ఉత్పత్తి ఫోటోలు/వీడియో చూసి Call, WhatsApp లేదా ఆర్డర్ పంపండి.' },
      { title: 'ట్రాక్టర్లు, పంపులు, పైపులు & పశువులు', body: '"Products for Farming" లో 1st & 2nd hand వ్యవసాయ ఉత్పత్తులను ఫోటోలు, వీడియోతో కొనండి లేదా అమ్మండి.' },
      { title: 'వ్యాపారులకు పంట దిగుబడి అమ్మండి', body: '"Sell Crop Yield" లో 13 పంట రకాలు, ఫోటోలు & వీడియో అప్‌లోడ్ చేసి Buyer Offers పొందండి.' },
      { title: 'ఆర్డర్లు & లైవ్ అలర్ట్‌లు', body: '"My Orders" లో షాప్ రిప్లై చూడండి మరియు Alerts లో "Turn On" నొక్కి వెంటనే అలర్ట్‌లు పొందండి.' },
    ],
  },
  shop_owner: {
    en: [
      { title: 'Complete Your Shop Profile', body: 'Open "Shop Profile & Photos", add shop name, phone, WhatsApp, address, delivery info, and shop photos.' },
      { title: 'Add Products with Photos & Video', body: 'In "Products & Barcode", scan barcodes and upload up to 6 product photos plus a demo video (<=3 MB or video link).' },
      { title: 'Update Stock Anytime', body: 'Use + and − buttons on any product card whenever bags or bottles are sold or restocked.' },
      { title: 'Reply to Farmer Orders & Doubts', body: 'Open "Orders & Farmer Inquiries" to mark Accept, Ready, Delivered, or reply — the farmer gets an instant alert.' },
      { title: 'Sell Farming Equipment & Pumps', body: 'Open the Equipment tab in your dashboard to also list water pumps, pipes, tools, or machinery.' },
    ],
    hi: [
      { title: 'दुकान प्रोफाइल पूरा करें', body: '"दुकान प्रोफाइल और फोटो" में नाम, फोन, पता, डिलीवरी व फोटो सेव करें।' },
      { title: 'फोटो और वीडियो के साथ उत्पाद जोड़ें', body: '"उत्पाद और बारकोड" में Scan Barcode से उत्पाद, 6 तक फोटो और डेमो वीडियो पब्लिश करें।' },
      { title: 'स्टॉक तुरंत अपडेट करें', body: '+ और − बटन से स्टॉक कम या ज्यादा करें।' },
      { title: 'किसानों के ऑर्डर का जवाब दें', body: '"Orders & Farmer Inquiries" में Accept, Ready, Delivered या उत्तर भेजें — किसान को तुरंत अलर्ट मिलेगा।' },
    ],
  },
  merchant: {
    en: [
      { title: 'Browse 13 All-India Crop Categories', body: 'Filter farmer crop yields by Rice, Chilli, Tobacco, Groundnut & more, plus specific crop varieties like Sona Masoori or Guntur S4.' },
      { title: 'Inspect Yield Photos & Sample Videos', body: 'Open any yield listing to check quality grade, stock, farmer location, sample photos, and crop video.' },
      { title: 'Send Direct Purchase Offers', body: 'Enter your offer price (₹), requested quantity, and transport preference — the farmer receives an instant alert.' },
      { title: 'Track Farmer Replies & Equipment', body: 'Check "My Buy Offers" for farmer acceptance/calls, or switch to Equipment & Livestock to buy/sell farm products.' },
    ],
    hi: [
      { title: 'भारत की 13 फसल श्रेणियाँ देखें', body: 'धान, मिर्च, तंबाकू, मूंगफली और खास किस्मों के अनुसार किसानों की फसल खोजें।' },
      { title: 'सैंपल फोटो और वीडियो जांचें', body: 'किसी भी फसल पर क्लिक करके क्वालिटी ग्रेड, मात्रा, फोटो और वीडियो देखें।' },
      { title: 'सीधा खरीद ऑफर भेजें', body: 'अपना ऑफर मूल्य (₹), मात्रा और ट्रांसपोर्ट चुनकर भेजें — किसान को तुरंत अलर्ट मिलेगा।' },
      { title: 'जवाब ट्रैक करें', body: '"My Buy Offers" में किसान का जवाब देखें या कृषि उपकरण बाजार भी देखें।' },
    ],
  },
};

const SUGGESTION_LABELS = {
  register: { en: 'How to Register?', hi: 'रजिस्टर कैसे करें?', te: 'రిజిస్టర్ ఎలా అవ్వాలి?' },
  login: { en: 'How to Sign In?', hi: 'लॉगिन कैसे करें?', te: 'లాగిన్ ఎలా అవ్వాలి?' },
  find_shops: { en: 'Nearby Shops & Details', hi: 'नजदीकी दुकानें', te: 'దగ్గరలోని షాపులు' },
  search_products: { en: 'Search Fertilizers & Prices', hi: 'खाद व कीमत खोजें', te: 'ఎరువులు & ధరలు' },
  delivery_call: { en: 'Orders, Call & Delivery', hi: 'कॉल और डिलीवरी', te: 'ఆర్డర్లు & డెలివరీ' },
  sell_yield: { en: 'Sell Crop Yield', hi: 'फसल उपज बेचें', te: 'పంట దిగుబడి అమ్మకం' },
  farming_equipment: { en: 'Tractors, Pumps & Cows', hi: 'ट्रैक्टर, पंप व पशु', te: 'ట్రాక్టర్లు & పశువులు' },
  merchant_portal: { en: 'Buyer / Merchant Guide', hi: 'खरीदार / व्यापारी गाइड', te: 'వ్యాపారి గाइड' },
  notifications_alerts: { en: 'Alerts & Install App', hi: 'अलर्ट व ऐप इंस्टॉल', te: 'అలర్ట్‌లు & యాప్' },
  shop_setup: { en: 'Shop Profile Setup', hi: 'शॉप प्रोफाइल सेटअप', te: 'షాప్ ప్రొఫైల్' },
  shop_inventory: { en: 'Barcode, Photos & Video', hi: 'बारकोड, फोटो व वीडियो', te: 'బార్‌కోడ్, ఫోటో & వీడియో' },
  shop_inquiries: { en: 'Reply to Farmer Orders', hi: 'किसान ऑर्डर जवाब', te: 'రైతు ఆర్డర్ల రిప్లై' },
  gps_location: { en: 'Set GPS Location', hi: 'GPS लोकेशन सेट करें', te: 'GPS లొకేషన్' },
  safety_usage: { en: 'Verify Weight & Dosage', hi: 'वजन व खुराक जांचें', te: 'బరువు & మోతాదు' },
  feedback: { en: 'Ask Admin / Feedback', hi: 'एडमिन से पूछें', te: 'అడ్మిన్‌కు అడగండి' },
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
  const roleKey =
    user?.role === 'shop_owner'
      ? 'shop_owner'
      : user?.role === 'merchant'
        ? 'merchant'
        : user
          ? 'farmer'
          : 'guest';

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

  const extraFarmerPrompts =
    lang === 'hi'
      ? ['फसल उपज (Crop Yield) कैसे बेचें?', 'ट्रैक्टर, पंप या गाय कैसे खरीदें/बेचें?', 'अलर्ट और ऐप इंस्टॉल कैसे करें?']
      : lang === 'te'
        ? ['పంట దిగుబడి ఎలా అమ్మాలి?', 'ట్రాక్టర్లు, పంపులు లేదా ఆవులు ఎలా కొనాలి?', 'అలర్ట్‌లు & యాప్ ఇన్‌స్టాల్ ఎలా?']
        : ['How do I sell my crop yield?', 'How do I buy tractors, pumps or cows?', 'How do I turn on alerts & install app?'];

  const extraShopPrompts =
    lang === 'hi'
      ? ['उत्पाद के 6 फोटो व डेमो वीडियो कैसे डालें?']
      : lang === 'te'
        ? ['ఉత్పత్తి ఫోటోలు & డెమో వీడియో ఎలా పెట్టాలి?']
        : ['How do I add product photos & video?'];

  const merchantPrompts =
    lang === 'hi'
      ? ['किसानों से फसल कैसे खरीदें?', 'सैंपल वीडियो देखकर ऑफर कैसे भेजें?', 'ट्रैक्टर और कृषि उपकरण कैसे देखें?', 'ऑफर अलर्ट कैसे चालू करें?']
      : lang === 'te'
        ? ['రైతుల నుండి పంటలు ఎలా కొనాలి?', 'వీడియో చూసి కొనుగోలు ఆఫర్ ఎలా పంపాలి?', 'ట్రాక్టర్లు & పరికరాలు ఎలా చూడాలి?', 'అలర్ట్‌లు ఎలా ఆన్ చేయాలి?']
        : ['How do I buy Rice, Chilli or Groundnut yields?', 'How do I watch crop videos & send offers?', 'How do I browse farming equipment?', 'How do I track farmer offer replies?'];

  const quickPrompts =
    roleKey === 'shop_owner'
      ? [t('qShop1'), t('qShop2'), ...extraShopPrompts, t('qShop3'), t('qShop4')]
      : roleKey === 'merchant'
        ? merchantPrompts
        : roleKey === 'farmer'
          ? [t('qFarmer1'), t('qFarmer2'), ...extraFarmerPrompts, t('qFarmer4')]
          : [
              t('qGuest1'),
              t('qGuest2'),
              t('qGuest3'),
              t('qGuest4'),
              lang === 'te' ? 'రైతు పంట ఎలా అమ్మాలి?' : lang === 'hi' ? 'किसान फसल कैसे बेचें?' : 'How do farmers sell crop yield?',
            ];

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
          suggestions: Array.isArray(res.suggestions) ? res.suggestions : [],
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
                          {msg.suggestions?.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {msg.suggestions.map((sid) => {
                                const lblObj = SUGGESTION_LABELS[sid];
                                const label = (lblObj && (lblObj[lang] || lblObj.en)) || sid.replace(/_/g, ' ');
                                return (
                                  <button
                                    key={sid}
                                    type="button"
                                    disabled={sending}
                                    onClick={() => askGuide(label)}
                                    className="rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 transition"
                                  >
                                    {label} →
                                  </button>
                                );
                              })}
                            </div>
                          )}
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
