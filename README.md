# Grasp

A computer-vision hand rehabilitation web app — webcam only, no extra
hardware, no login (role-based profile selection instead).

## Workflow

1. **Physician** picks/creates their profile, then demonstrates an exercise in
   front of the webcam (`Physician → Exercise Library → Calibrate new
   exercise`). The system tracks the hand with MediaPipe, records the metric
   over time, and derives thresholds: range of motion, average rep duration,
   and a smoothness baseline.
2. The physician assigns the exercise to a patient with a prescribed
   repetition count (`Physician → Patients → [patient] → Assign from
   library`).
3. **Patient** picks their profile (`/patient`), opens an assigned exercise,
   and performs it in front of the webcam. Live feedback shows a rep counter,
   range-of-motion gauge, and phase-aware form cue.
4. On finishing, the system scores the attempt against the physician's
   calibrated thresholds across four parameters — range of motion, speed,
   smoothness, and completion — and stores it.
5. Both the physician (`Patient → Export Report`) and the patient
   (`My Report`) can open a full report showing every parameter behind the
   score — target ROM/tempo/smoothness per exercise, every attempt's
   sub-scores, and a per-repetition breakdown (min/max reached, duration,
   jerk) — then print it to PDF or download it as CSV (summary or per-rep).

## Exercise types

Exercise metrics use one hand's 21 MediaPipe landmarks:

- **Fist Bend** — average fingertip-to-wrist distance (grip ROM)
- **Tendon Glides** — overall finger curl/open range; the camera does not
   distinguish every intermediate tendon-glide shape
- **Finger Lifts** — greatest fingertip-to-knuckle distance, as a proxy for
   lifting one finger at a time
- **Thumb Touch** — thumb-tip to little-fingertip distance
- **Wrist Extension & Flexion** — palm orientation in the camera view; this is
   a proxy and does not measure wrist angle relative to the forearm
- **Finger Spread** — average distance between adjacent fingertips (abduction)

Rep detection uses a hysteresis state machine over the metric time series
(`src/lib/handMetrics.ts`), so it's robust to jitter near the midpoint.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- Prisma + SQLite for local development
- `@mediapipe/tasks-vision` HandLandmarker — runs entirely client-side in the
  browser (webcam frames never leave the device)
- Recharts for the physician's progress charts

## Running locally

1. Copy `.env.example` to `.env`. The default points Prisma at the local file
   `prisma/dev.db`; `.gitignore` keeps that database out of Git.
2.
   ```bash
   npm install
   npx prisma db push   # creates prisma/dev.db and its tables
   npm run dev
   ```

Open http://localhost:3000. First run needs internet once, to fetch the
MediaPipe wasm runtime + hand-landmark model from a CDN (cached by the browser
after that). Camera access requires `localhost` or HTTPS.

## Deployment

This SQLite file setup is for local development. Vercel serverless functions
have ephemeral filesystems, so a `file:` database will not reliably persist
patient records between requests or instances. Do not deploy this local SQLite
configuration for real patient data. A persistent production database (for
example, a SQLite-compatible hosted service with its Prisma driver adapter) and
a deliberate data migration are needed before using the deployed site.

Switching from the previous Postgres setup does not copy any existing records;
the local SQLite database starts empty.

## Data model

See `prisma/schema.prisma`. Key entities: `Physician`, `Patient`, `Exercise`
(physician-authored template with calibrated thresholds), `PatientExercise`
(assignment, with per-patient rep overrides), `Attempt` (one scored patient
session, with a JSON `repDetails` field holding the full per-rep breakdown
used by the report/export views).

## Notes / limitations (v1 scope)

- No authentication — profile selection only. Since patient/report data is
  now reachable by anyone with the URL once deployed, don't put real patient
  PII in it without adding auth first.
- Single hand tracked per session (`numHands: 1`).
- Scoring weights (ROM 40% / completion 30% / speed 15% / smoothness 15%) are
  a reasonable default, not clinically validated — tune in
  `src/lib/handMetrics.ts` (`scoreAttempt`) if needed.
