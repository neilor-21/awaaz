import type { LanguageCode } from "./taxonomy";

export interface LangStrings {
  code: LanguageCode;
  nativeLabel: string;
  speechLang: string;
  greeting: string;
  noMiddleman: string;
  speakBtn: string;
  checkStatusBtn: string;
  stopBtn: string;
  typeInsteadBtn: string;
  lowConfidence: string;
  noisyHint: string;
  confirmPrompt: string;
  closureQuestion: string;
  askLocation: string;
  askDuration: string;
  askUrgency: string;
}

export const LANGUAGES: Record<LanguageCode, LangStrings> = {
  en: {
    code: "en",
    nativeLabel: "English",
    speechLang: "en-IN",
    greeting: "Tell me about your problem in your own words.",
    noMiddleman: "You can file this yourself. No agent is needed.",
    speakBtn: "Speak Your Complaint",
    checkStatusBtn: "Check Status",
    stopBtn: "Stop Recording",
    typeInsteadBtn: "Type Instead",
    lowConfidence: "I did not catch that. Please say it again a little slower.",
    noisyHint: "Background noise is high. Try moving somewhere quieter if you can.",
    confirmPrompt: "Is this correct? Say yes or tell me what to change.",
    closureQuestion: "Was your problem fixed? Say yes or no.",
    askLocation: "Which ward, area, or PIN code is this in?",
    askDuration: "How many days or weeks has this been happening?",
    askUrgency: "Is anyone at immediate risk right now?",
  },
  hi: {
    code: "hi",
    nativeLabel: "हिन्दी",
    speechLang: "hi-IN",
    greeting: "अपनी समस्या अपने शब्दों में बताइए।",
    noMiddleman: "आप यह शिकायत खुद दर्ज कर सकते हैं। किसी एजेंट की ज़रूरत नहीं है।",
    speakBtn: "अपनी शिकायत बोलें",
    checkStatusBtn: "स्थिति जांचें",
    stopBtn: "रिकॉर्डिंग रोकें",
    typeInsteadBtn: "लिखकर बताएं",
    lowConfidence: "मैं समझ नहीं पाया। कृपया थोड़ा धीरे दोबारा बोलें।",
    noisyHint: "पीछे शोर ज़्यादा है। संभव हो तो किसी शांत जगह जाएं।",
    confirmPrompt: "क्या यह सही है? हाँ कहें या बताएं क्या बदलना है।",
    closureQuestion: "क्या आपकी समस्या ठीक हो गई? हाँ या ना कहें।",
    askLocation: "यह समस्या किस वार्ड, इलाके या पिन कोड में है?",
    askDuration: "यह समस्या कितने दिनों से चल रही है?",
    askUrgency: "क्या अभी किसी को तुरंत खतरा है?",
  },
  ta: {
    code: "ta",
    nativeLabel: "தமிழ்",
    speechLang: "ta-IN",
    greeting: "உங்கள் பிரச்சனையை உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள்.",
    noMiddleman: "இதை நீங்களே பதிவு செய்யலாம். எந்த இடைத்தரகரும் தேவையில்லை.",
    speakBtn: "புகாரை பேசுங்கள்",
    checkStatusBtn: "நிலையை சரிபார்க்கவும்",
    stopBtn: "பதிவை நிறுத்து",
    typeInsteadBtn: "தட்டச்சு செய்யவும்",
    lowConfidence: "எனக்குப் புரியவில்லை. தயவுசெய்து மெதுவாக மீண்டும் சொல்லுங்கள்.",
    noisyHint: "பின்னணி சத்தம் அதிகமாக உள்ளது. முடிந்தால் அமைதியான இடத்திற்கு செல்லுங்கள்.",
    confirmPrompt: "இது சரியா? சரி என்று சொல்லுங்கள் அல்லது மாற்ற வேண்டியதை சொல்லுங்கள்.",
    closureQuestion: "உங்கள் பிரச்சனை தீர்ந்ததா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.",
    askLocation: "இது எந்த வார்டு, பகுதி அல்லது பின்கோடு?",
    askDuration: "இந்தப் பிரச்சனை எத்தனை நாட்களாக உள்ளது?",
    askUrgency: "இப்போது யாருக்காவது உடனடி ஆபத்து உள்ளதா?",
  },
  bn: {
    code: "bn",
    nativeLabel: "বাংলা",
    speechLang: "bn-IN",
    greeting: "আপনার সমস্যার কথা নিজের ভাষায় বলুন।",
    noMiddleman: "আপনি নিজেই এটি জমা দিতে পারেন। কোনো দালাল বা এজেন্টের প্রয়োজন নেই।",
    speakBtn: "অভিযোগ বলুন",
    checkStatusBtn: "অবস্থা দেখুন",
    stopBtn: "রেকর্ডিং থামান",
    typeInsteadBtn: "লিখে জানান",
    lowConfidence: "আমি বুঝতে পারিনি। অনুগ্রহ করে একটু ধীরে আবার বলুন।",
    noisyHint: "চারপাশে শব্দ বেশি। সম্ভব হলে একটু শান্ত জায়গায় যান।",
    confirmPrompt: "এটি কি ঠিক আছে? হ্যাঁ বলুন বা কী পরিবর্তন করতে হবে জানান।",
    closureQuestion: "আপনার সমস্যা কি সমাধান হয়েছে? হ্যাঁ বা না বলুন।",
    askLocation: "এটি কোন ওয়ার্ড, এলাকা বা পিন কোডে?",
    askDuration: "এই সমস্যা কতদিন ধরে চলছে?",
    askUrgency: "এখন কি কারো তাৎক্ষণিক ঝুঁকি আছে?",
  },
};