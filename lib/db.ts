import type { CaseStatus, LanguageCode, Urgency } from "./taxonomy";

export interface StatusEvent {
  status: CaseStatus;
  note: string;
  created_at: string;
}

export interface CaseRecord {
  id: string;
  case_code: string;
  transcript: string;
  language: LanguageCode;
  category: string;
  department: string;
  location: string;
  duration: string;
  urgency: Urgency;
  status: CaseStatus;
  confidence: number;
  needs_human_review: boolean;
  emergency: boolean;
  expected_resolution: string;
  created_at: string;
  events: StatusEvent[];
}

const SEED_CASES: CaseRecord[] = [
  {
    id: "seed-1",
    case_code: "AWZ-2026-000101",
    transcript: "हमारे वार्ड 12 में मेन रोड की स्ट्रीट लाइट पिछले 5 दिन से खराब है।",
    language: "hi",
    category: "streetlight",
    department: "Municipal Electrical & Streetlight Wing",
    location: "Ward 12, Main Road",
    duration: "5 days",
    urgency: "medium",
    status: "in_progress",
    confidence: 0.91,
    needs_human_review: false,
    emergency: false,
    expected_resolution: "48 hours",
    created_at: "2026-11-26T09:30:00.000Z",
    events: [
      { status: "received", note: "Complaint filed by voice", created_at: "2026-11-26T09:30:00.000Z" },
      { status: "assigned", note: "Assigned to Municipal Electrical & Streetlight Wing", created_at: "2026-11-26T10:15:00.000Z" },
      { status: "in_progress", note: "Lineman scheduled for inspection", created_at: "2026-11-27T11:00:00.000Z" },
    ],
  },
  {
    id: "seed-2",
    case_code: "AWZ-2026-000102",
    transcript: "எங்கள் வார்டு 7 தெருவில் கடந்த 4 நாட்களாக குடிநீர் வரவில்லை.",
    language: "ta",
    category: "water_supply",
    department: "Municipal Water Department",
    location: "Ward 7",
    duration: "4 days",
    urgency: "high",
    status: "assigned",
    confidence: 0.89,
    needs_human_review: false,
    emergency: false,
    expected_resolution: "24–48 hours",
    created_at: "2026-11-27T08:00:00.000Z",
    events: [
      { status: "received", note: "Complaint filed by voice", created_at: "2026-11-27T08:00:00.000Z" },
      { status: "assigned", note: "Assigned to Municipal Water Department", created_at: "2026-11-27T09:10:00.000Z" },
    ],
  },
  {
    id: "seed-3",
    case_code: "AWZ-2026-000103",
    transcript: "Meri budhapa pension Ward 4 mein pichle 2 mahine se nahi aayi hai.",
    language: "hi",
    category: "pension_welfare",
    department: "Social Welfare & Pension Department",
    location: "Ward 4",
    duration: "2 months",
    urgency: "medium",
    status: "resolved",
    confidence: 0.86,
    needs_human_review: false,
    emergency: false,
    expected_resolution: "7 days",
    created_at: "2026-11-20T11:00:00.000Z",
    events: [
      { status: "received", note: "Complaint filed by voice", created_at: "2026-11-20T11:00:00.000Z" },
      { status: "assigned", note: "Assigned to Social Welfare & Pension Department", created_at: "2026-11-21T10:00:00.000Z" },
      { status: "in_progress", note: "Bank KYC verification checked", created_at: "2026-11-23T14:00:00.000Z" },
      { status: "resolved", note: "Pending pension installment released", created_at: "2026-11-25T16:30:00.000Z" },
    ],
  },
  {
    id: "seed-4",
    case_code: "AWZ-2026-000104",
    transcript: "আমাদের এলাকায় চার দিন ধরে নর্দমা জমে আছে।",
    language: "bn",
    category: "drainage_sanitation",
    department: "Sanitation & Drainage Department",
    location: "Block B Market Lane",
    duration: "4 days",
    urgency: "high",
    status: "received",
    confidence: 0.84,
    needs_human_review: true,
    emergency: false,
    expected_resolution: "48 hours",
    created_at: "2026-11-28T07:45:00.000Z",
    events: [
      { status: "received", note: "Complaint filed by voice (flagged for review)", created_at: "2026-11-28T07:45:00.000Z" },
    ],
  },
  {
    id: "seed-5",
    case_code: "AWZ-2026-000105",
    transcript: "Ration shop near bus stand has been closed for 3 days.",
    language: "en",
    category: "ration_pds",
    department: "Food & Civil Supplies Department",
    location: "Near Bus Stand",
    duration: "3 days",
    urgency: "medium",
    status: "assigned",
    confidence: 0.92,
    needs_human_review: false,
    emergency: false,
    expected_resolution: "3–5 days",
    created_at: "2026-11-28T10:20:00.000Z",
    events: [
      { status: "received", note: "Complaint filed by voice", created_at: "2026-11-28T10:20:00.000Z" },
      { status: "assigned", note: "Assigned to Food & Civil Supplies Department", created_at: "2026-11-28T11:00:00.000Z" },
    ],
  },
];

// Global store survives hot reloads in dev
const globalStore = globalThis as unknown as { __awaazCases?: CaseRecord[] };
if (!globalStore.__awaazCases) {
  globalStore.__awaazCases = [...SEED_CASES];
}

export function listCases(filters?: {
  department?: string;
  urgency?: string;
  status?: string;
}): CaseRecord[] {
  const all = globalStore.__awaazCases ?? [];
  return all.filter((c) => {
    if (filters?.department && filters.department !== "all" && c.department !== filters.department) return false;
    if (filters?.urgency && filters.urgency !== "all" && c.urgency !== filters.urgency) return false;
    if (filters?.status && filters.status !== "all" && c.status !== filters.status) return false;
    return true;
  });
}

export function getCaseByCode(code: string): CaseRecord | null {
  const norm = code.trim().toUpperCase();
  return (globalStore.__awaazCases ?? []).find((c) => c.case_code.toUpperCase() === norm) ?? null;
}

export function createCase(input: Omit<CaseRecord, "id" | "case_code" | "status" | "created_at" | "events">): CaseRecord {
  const num = Math.floor(100000 + Math.random() * 900000);
  const now = new Date().toISOString();
  const record: CaseRecord = {
    ...input,
    id: `case-${Date.now()}`,
    case_code: `AWZ-2026-${num}`,
    status: "received",
    created_at: now,
    events: [{ status: "received", note: "Complaint filed by voice", created_at: now }],
  };
  globalStore.__awaazCases = [record, ...(globalStore.__awaazCases ?? [])];
  return record;
}

export function updateCaseStatus(code: string, status: CaseStatus, note?: string): CaseRecord | null {
  const target = getCaseByCode(code);
  if (!target) return null;
  const now = new Date().toISOString();
  target.status = status;
  if (status === "reopened") {
    target.needs_human_review = true;
  }
  target.events.push({
    status,
    note: note || `Status updated to ${status.replace("_", " ")}`,
    created_at: now,
  });
  return target;
}