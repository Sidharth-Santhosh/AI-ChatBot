# LEO AI — AI Chatbot Web Application

A responsive, full-stack AI chatbot web application built with **React**, **Vite**, **Firebase Authentication**, **Vercel Serverless Functions**, and the **Groq API**. Only authenticated users can access the chatbot, and every AI request is verified securely on the backend using the Firebase Admin SDK.

---

## Features

- **User Authentication:** Email & password signup, login, and logout powered by Firebase Authentication.
- **Protected Routes:** Unauthenticated visitors are redirected to `/login`; signed-in users are redirected away from `/login` and `/signup`.
- **Secure AI Backend:** Vercel Serverless Function (`/api/chat`) verifies the user's Firebase ID token before calling Groq—keeping `GROQ_API_KEY` and Firebase Admin credentials strictly on the server.
- **Conversation Context:** Sends active session history to Groq so LEO AI remembers earlier messages in the conversation.
- **Modern Chat Dashboard:**
  - Collapsible sidebar with **New Chat**, persistent per-user chat history (`localStorage`), delete chat, user profile, and highlighted **Log out** button.
  - Starter prompt cards on the welcome screen with the official **LEO AI** dark & light logos.
  - **Multimodal Attachments:** Upload images, take live photos with your camera, attach code/text files, paste screenshots, or drag-and-drop onto the composer (powered by Groq Vision `qwen/qwen3.8-27b`).
  - Smooth 60fps typing animation with **Stop Generation**, **Copy**, **Regenerate**, inline user **Message Editing**, floating **Scroll-to-Bottom (`↓`)**, and clean math/markdown/code-block formatting.
  - Real-time local date & time awareness so LEO AI can answer time/date questions accurately.
  - **Pure-Black Dark Mode** and **Light Mode** (crisp black & cobalt-blue) toggle.
  - Fully responsive layout for desktop and mobile devices.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, React Router DOM, CSS3 |
| **Authentication** | Firebase Authentication (Email & Password) |
| **Backend** | Vercel Serverless Functions (Node.js, ESM) |
| **Token Verification** | Firebase Admin SDK (`firebase-admin`) |
| **AI Integration** | Groq SDK (`groq-sdk`) using `openai/gpt-oss-120b` (text) & `qwen/qwen3.8-27b` (vision) |
| **Version Control** | Git & GitHub |
| **Deployment** | Vercel |

---

## Architecture

```text
+-------------------+       1. Sign Up / Log In        +-----------------------+
|                   | -------------------------------> |                       |
|   React Frontend  | <------------------------------- | Firebase Auth (Cloud) |
|   (Vite + Router) |       2. Firebase ID Token       +-----------------------+
+-------------------+
         |
         |  3. POST /api/chat
         |     Header: Authorization: Bearer <ID_TOKEN>
         |     Body:   { messages: [...] }
         v
+----------------------------------------+
|  Vercel Serverless Function (/api/chat) |
|  4. Verify token via firebase-admin     |
|  5. Validate & sanitize messages        |
|  6. Call Groq SDK with GROQ_API_KEY     |
+----------------------------------------+
         |                         ^
         |  7. Prompt + History    |  8. AI Reply
         v                         |
+----------------------------------------+
|           Groq Cloud API               |
|         (openai/gpt-oss-120b)          |
+----------------------------------------+
```

### Security Highlights
- `GROQ_API_KEY` and `FIREBASE_PRIVATE_KEY` exist **only** in server environment variables and are never bundled into `src/`.
- Every `POST /api/chat` request must include a valid Firebase ID token; unauthenticated or forged requests are rejected with `401 Unauthorized`.
- `.env.local` is listed in `.gitignore` so secrets are never pushed to GitHub.

---

## Project Structure

```text
AI-ChatBot/
├── api/
│   └── chat.js                 # Protected Vercel Serverless Function (Firebase Admin + Groq)
├── public/
│   ├── leo-icon.png            # LEO AI square favicon & navbar icon
│   ├── leo-logo-light.png      # Official LEO AI logo (light theme)
│   └── leo-logo.png            # Official LEO AI logo (dark theme)
├── scripts/
│   └── test-groq.mjs           # Standalone local test script for /api/chat
├── src/
│   ├── components/
│   │   ├── CameraModal.jsx     # Live webcam/phone camera capture modal
│   │   ├── Chat.jsx            # Main chat dashboard, context, attachments & controls
│   │   ├── LeoLogo.jsx         # Theme-aware official LEO AI logo component
│   │   ├── Login.jsx           # Email/password login page
│   │   ├── Message.jsx         # Markdown/math/code formatting, Copy, Edit & Regenerate
│   │   ├── Navbar.jsx          # Top navigation bar, theme toggle & Clear chat
│   │   ├── Sidebar.jsx         # New Chat, recent chats, profile & Logout
│   │   └── Signup.jsx          # User registration page
│   ├── context/
│   │   └── AuthContext.jsx     # Global Firebase auth state & ID token helper
│   ├── firebase/
│   │   └── config.js           # Frontend Firebase client initialization
│   ├── services/
│   │   └── chatService.js      # Fetch wrapper for /api/chat with AbortController
│   ├── utils/
│   │   └── fileHelpers.js      # Client-side image compression & text file reader
│   ├── App.jsx                 # Routes, ProtectedRoute, PublicRoute & theme init
│   ├── main.jsx                # React root with BrowserRouter & AuthProvider
│   └── style.css               # Pure-black dark & light themes + responsive styles
├── .env.example                # Safe template of required environment variables
├── .gitignore                  # Ignores node_modules, dist, .env, and .env.local
├── index.html                  # HTML entry file
├── package.json                # Project scripts & dependencies
├── vercel.json                 # SPA rewrite rules for React Router on Vercel
├── vite.config.js              # Vite config + local dev /api/chat middleware
└── README.md                   # Project documentation
```

---

## Installation Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Sidharth-Santhosh/AI-ChatBot.git
   cd AI-ChatBot
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

---

## Firebase Setup

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Enable **Email/Password** authentication:
   - Open **Authentication → Sign-in method → Email/Password → Enable → Save**.
3. Get **Frontend Web Configuration**:
   - Open **Project settings → Your apps → Web (`</>`)** and register your app.
   - Copy `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId`.
4. Get **Backend Admin Credentials**:
   - Open **Project settings → Service accounts → Generate new private key**.
   - Keep the downloaded JSON file outside the repository and extract `project_id`, `client_email`, and `private_key`.

---

## Groq Setup

1. Create an account at [GroqCloud Console](https://console.groq.com/).
2. Navigate to **API Keys → Create API Key** and copy your key (`gsk_...`).

---

## Environment Variable Setup

Create a `.env.local` file in the project root (copy from `.env.example`) and fill in your credentials:

```env
# Backend Only (Never expose in frontend)
GROQ_API_KEY=your_groq_api_key_here
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_CLIENT_EMAIL=your_firebase_client_email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY\n-----END PRIVATE KEY-----\n"

# Frontend (Public Firebase Web Config)
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
```

---

## Local Execution Instructions

Start the development server (serves both the React frontend and `/api/chat` locally):

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Deployment Instructions (Vercel)

1. Push the repository to GitHub (confirm `.env.local` is **not** committed).
2. Log in to [Vercel](https://vercel.com/) and click **Add New → Project**.
3. Import your `AI-ChatBot` GitHub repository (Vercel auto-detects **Vite**).
4. In **Environment Variables**, add all 10 variables from `.env.local` (`GROQ_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and the 6 `VITE_FIREBASE_*` keys).
5. Click **Deploy**.
6. Once deployed, test signup, login, protected routes, AI chat, theme switching, mobile layout, and logout on your live URL.

---

## Screenshots

> Add screenshots of your running application in a `docs/screenshots/` folder and update the paths below:

- **Login Page (Dark / Light):** `docs/screenshots/login.png`
- **Signup Page:** `docs/screenshots/signup.png`
- **Chat Dashboard (Desktop):** `docs/screenshots/chat-desktop.png`
- **Chat Dashboard (Mobile):** `docs/screenshots/chat-mobile.png`

---

## Project Links

- **GitHub Repository:** [https://github.com/Sidharth-Santhosh/AI-ChatBot](https://github.com/Sidharth-Santhosh/AI-ChatBot)
- **Live Deployment (Vercel):** [https://ai-chat-bot-kappa.vercel.app](https://ai-chat-bot-kappa.vercel.app)
