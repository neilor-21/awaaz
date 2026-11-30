# Awaaz — Voice-First Civic Grievance Filing

**Awaaz** helps citizens—especially low-literacy, elderly, and first-time smartphone users—file civic complaints in their own language by speaking instead of filling out complex English forms.

> *"You can file this yourself. No agent is needed."*

## Key Features
- **Multilingual Voice-First Flow:** Supports **English, Hindi (हिन्दी), Tamil (தமிழ்), Bengali (বাংলা)**, and **Hinglish** code-switching.
- **Zero-Key Offline/Demo Mode:** Boots and runs end-to-end with **no `.env` file** using browser Web Speech API, deterministic extraction fallback, and seeded in-memory + `localStorage` cases.
- **3-Question Clarification Loop:** Asks at most 3 short spoken questions for missing fields (location, duration, urgency) and reads back the structured case card for voice/tap confirmation.
- **Safety & Escalation:** Detects emergency phrases (fire, medical, violence) to immediately display **112** emergency call actions; flags low-confidence or ambiguous cases for human review.
- **Case Tracking & Admin Dashboard:** Generates a spoken Case ID (`AWZ-2026-XXXXXX`), 4-step status timeline, post-resolution confirmation (`"Was your problem fixed?"`), and a filterable Admin Queue (`/admin`).

## Quick Start (One-Command Docker)
```bash
docker compose up --build