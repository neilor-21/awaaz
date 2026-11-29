export type Urgency = "low" | "medium" | "high" | "emergency";
export type CaseStatus = "received" | "assigned" | "in_progress" | "resolved" | "reopened";
export type LanguageCode = "en" | "hi" | "ta" | "bn";

export interface CategoryInfo {
  id: string;
  label: string;
  department: string;
  expectedResolution: string;
  keywords: string[];
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: "water_supply",
    label: "Water supply",
    department: "Municipal Water Department",
    expectedResolution: "24–48 hours",
    keywords: ["water", "paani", "pani", "tap", "नल", "पानी", "தண்ணீர்", "குடிநீர்", "পানি", "জল"],
  },
  {
    id: "streetlight",
    label: "Streetlight",
    department: "Municipal Electrical & Streetlight Wing",
    expectedResolution: "48 hours",
    keywords: ["streetlight", "street light", "light", "lamp", "बत्ती", "लाइट", "தெருவிளக்கு", "আলো", "বাতি"],
  },
  {
    id: "road_pothole",
    label: "Road and pothole",
    department: "Public Works & Roads Department",
    expectedResolution: "5–7 days",
    keywords: ["road", "pothole", "सड़क", "गड्ढा", "சாலை", "রাস্তা", "গর্ত"],
  },
  {
    id: "drainage_sanitation",
    label: "Drainage and sanitation",
    department: "Sanitation & Drainage Department",
    expectedResolution: "48 hours",
    keywords: ["drain", "sewer", "gutter", "नाली", "गटर", "கழிவுநீர்", "নর্দমা", "ড্রেন"],
  },
  {
    id: "waste_collection",
    label: "Waste collection",
    department: "Solid Waste Management Department",
    expectedResolution: "24 hours",
    keywords: ["garbage", "waste", "trash", "कूड़ा", "कचरा", "குப்பை", "আবর্জনা", "ময়লা"],
  },
  {
    id: "ration_pds",
    label: "Ration / PDS",
    department: "Food & Civil Supplies Department",
    expectedResolution: "3–5 days",
    keywords: ["ration", "pds", "राशन", "ரேஷன்", "রেশন"],
  },
  {
    id: "pension_welfare",
    label: "Pension and welfare",
    department: "Social Welfare & Pension Department",
    expectedResolution: "7 days",
    keywords: ["pension", "welfare", "पेंशन", "ஓய்வூதியம்", "পেনশন", "ভাতা"],
  },
  {
    id: "electricity",
    label: "Electricity",
    department: "State Electricity Distribution Board",
    expectedResolution: "12–24 hours",
    keywords: ["electricity", "power", "bijli", "बिजली", "மின்சாரம்", "বিদ্যুৎ"],
  },
  {
    id: "property_tax_certificate",
    label: "Property tax or civic certificate",
    department: "Municipal Revenue & Citizen Services",
    expectedResolution: "5–7 days",
    keywords: ["tax", "certificate", "birth", "death", "प्रमाण", "சான்றிதழ்", "ট্যাক্স", "সনদ"],
  },
  {
    id: "other",
    label: "Other / needs human review",
    department: "Citizen Grievance Cell",
    expectedResolution: "3–5 days",
    keywords: [],
  },
];

export const EMERGENCY_KEYWORDS = [
  "fire", "aag", "आग", "தீ", "আগুন",
  "accident", "injury", "blood", "bleeding", "chot", "चोट", "রক্ত",
  "violence", "attack", "assault", "threat", "marpit", "मारपीट",
  "medical emergency", "unconscious", "heart attack", "ambulance",
  "electric shock", "live wire", "करंट", "collapse",
];

export interface DemoSample {
  id: string;
  label: string;
  language: LanguageCode;
  transcript: string;
}

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "demo-hi-streetlight",
    label: "Broken Streetlight (Hindi)",
    language: "hi",
    transcript: "हमारे वार्ड 12 में मेन रोड की स्ट्रीट लाइट पिछले 5 दिन से खराब है, रात में बहुत अंधेरा रहता है।",
  },
  {
    id: "demo-ta-water",
    label: "Water Supply Issue (Tamil)",
    language: "ta",
    transcript: "எங்கள் வார்டு 7 தெருவில் கடந்த 4 நாட்களாக குடிநீர் வரவில்லை.",
  },
  {
    id: "demo-hinglish-pension",
    label: "Delayed Pension (Hinglish)",
    language: "hi",
    transcript: "Meri budhapa pension Ward 4 mein pichle 2 mahine se nahi aayi hai, bahut dikkat ho rahi hai.",
  },
];