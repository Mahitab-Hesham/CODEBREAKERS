<div align="center">

# ⚡ CODEBREAKERS

### Learn to Code. Dare to Decode.

**An AI-powered 3D programming learning game that transforms coding fundamentals into interactive missions, spatial puzzles, and hands-on challenges.**

<br/>

<img src="public/assets/aistudio/Screenshot_2026-11-22_145355_27e527c9.png" alt="CODEBREAKERS Game Preview" width="100%"/>

<br/>

<img src="public/assets/aistudio/Byte_7f75e521.jpg" alt="Byte - CODEBREAKERS Robot Mascot" width="180"/>

### Meet Byte — Your Coding Companion 🤖

<br/>

</div>

---

## 🌌 About The Project

**CODEBREAKERS** is an AI-powered educational game designed to make learning programming more engaging, interactive, and accessible for beginners.

Instead of learning programming through traditional lessons alone, players explore a futuristic 3D environment, solve coding challenges, and build logical solutions using interactive programming blocks.

Guided by **Byte**, a friendly robot companion, students learn fundamental programming concepts through exploration, experimentation, and problem-solving.

The platform combines 3D gameplay, adaptive learning, AI-powered tutoring, and accessibility-oriented features to create a more engaging programming learning experience.

## 🎮 Core Features

### 🧩 Interactive 3D Coding Gameplay
- Build programs using interactive 3D code blocks.
- Drag, arrange, reorder, and remove programming statements.
- Execute the arranged blocks and receive instant feedback.
- Explore an immersive 3D learning environment.
- Interact with Byte as he moves, reacts, and responds to gameplay.

### 🗺️ Progressive Learning Worlds

Explore programming fundamentals through four learning worlds:

| World | Programming Concept |
|---|---|
| 🌱 The Beginning | Variables |
| ⚙️ Logic Gates | Conditional Statements |
| 🔄 Loop Dimension | Loops |
| 🧪 Function Lab | Functions |

Each world introduces programming concepts through beginner-friendly missions and practical challenges.

### 🤖 Byte AI Tutor
- AI-powered programming assistance using Google Gemini.
- Progressive hints that guide students without immediately revealing the answer.
- Three levels of guidance:
  1. Clue
  2. Concept / Structure
  3. Guided Step-by-Step Solution
- Local rule-based fallback when the Gemini service is unavailable.

### 🧠 Adaptive Learning
- Placement assessment to understand the learner's starting level.
- Adaptive challenge logic.
- Concept mastery tracking.
- Feedback based on student performance and attempts.

### 📊 Student Progress Tracking
- Track completed challenges.
- Record attempts and learning progress.
- Monitor concept mastery.
- Generate progress reports.

### ♿ Accessibility-Oriented Learning
- Alternative 2D code-building view.
- Keyboard-accessible code block actions.
- Reduced-motion support.
- No countdown timers or time-pressure penalties.
- Independent sound effects and music controls.

---

## 🛠️ Tech Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- Three.js

### Backend
- Node.js
- Express.js
- PostgreSQL
- Supabase

### Artificial Intelligence
- Google Gemini API
- Adaptive Learning Logic
- Rule-Based AI Tutor Fallback

### Animation & Audio
- GSAP
- Motion
- Howler.js

### Additional Tools
- Git & GitHub
- Python (ML prototype)
- npm

---

## 🏗️ Project Architecture

```text
CODEBREAKERS/
│
├── ml/                         # Machine learning prototype
│
├── public/                     # Static assets
│
├── server/
│   ├── middleware/             # Authentication middleware
│   ├── migrations/             # Database migrations
│   ├── models/                 # Database models
│   ├── routes/                 # Backend API routes
│   ├── db.ts                   # PostgreSQL connection
│   ├── tutorService.ts         # AI tutoring service
│   └── misconceptionService.ts # Misconception analysis
│
├── src/
│   ├── audio/                  # Sound engine
│   ├── components/
│   │   ├── accessibility/
│   │   ├── auth/
│   │   ├── common/
│   │   ├── game/
│   │   ├── maze/
│   │   ├── screens/
│   │   └── tutor/
│   ├── context/
│   ├── data/
│   ├── engine/
│   ├── services/
│   ├── three/
│   └── App.tsx
│
├── .env.example
├── package.json
├── server.ts
└── vite.config.ts
```

---

## 🚀 Getting Started

Follow these steps to run CODEBREAKERS locally.

### 1. Prerequisites

Make sure you have installed:

- Node.js 22+
- npm
- A Supabase PostgreSQL database
- A Google Gemini API key for cloud AI tutoring

### 2. Clone the Repository

```bash
git clone https://github.com/Mahitab-Hesham/CODEBREAKERS.git

cd CODEBREAKERS
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as a template.

```bash
# Google Gemini API
GEMINI_API_KEY=YOUR_GEMINI_API_KEY

# AI Usage Limit
GEMINI_DAILY_LIMIT_PER_STUDENT=5

# Supabase PostgreSQL
DATABASE_URL=YOUR_SUPABASE_DATABASE_URL

# Application URL
APP_URL=http://localhost:3000

# Authentication Secret
JWT_SECRET=YOUR_SECURE_RANDOM_SECRET
```

**Important:**
- Configure your own API keys and database credentials.
- Initialize the PostgreSQL database with the schema required by the backend.
- Never commit your `.env` file or expose private credentials.
- The repository includes `.env.example` as a configuration template.

### 5. Run the Development Server

```bash
npm run dev
```

Open your browser at:

```text
http://localhost:3000
```

### 6. Build for Production

```bash
npm run lint

npm run build
```

---

## 🔐 Security

CODEBREAKERS includes backend security measures such as:

- JWT-based authentication.
- Password hashing.
- Server-side API key handling.
- Database access through a restricted application role.
- Input validation and API rate limiting.

Never expose environment variables or private credentials in the frontend or public repository.

---

## 🎯 Project Vision

Our vision is to make programming education more interactive and approachable by transforming abstract programming concepts into experiences students can explore, build, and understand.

**CODEBREAKERS is more than a coding game — it's a different way to experience learning.**

<div align="center">

### ⚡ Learn to Code. Dare to Decode.

**Explore. Build. Experiment. Master.**

</div>

---

## 👩‍💻 Maintainer

**Mahitab Hesham**

[GitHub Profile](https://github.com/Mahitab-Hesham)

---

<div align="center">

Made with ❤️ and a passion for technology, programming, and education.

</div>