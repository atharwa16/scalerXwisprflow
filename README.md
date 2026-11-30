# Apna Hisaab

> *Aap bas boliye, hisaab hum rakhenge.* (आप बस बोलिए, हिसाब हम रखेंगे।)

Apna Hisaab is a voice-first accounting prototype built for Indian commercial drivers and small fleet owners to log trip income, diesel, toll, parking, and pending amounts in natural Hindi, Hinglish, English, Marathi, Kannada, and other Indian languages. Styled like a handwritten *khata* (ruled-paper ledger book), it runs out of the box with zero API keys or external dependencies, and includes per-user password-protected accounts with persistent server-side storage.

## Key Features

- **Handwritten *Khata* Notebook UI**: Ruled-paper aesthetic with hand-drawn borders, handwritten typography, and ink-coded accounting (green for income, red for expenses, light-blue pen for profit).
- **Per-User Accounts & Data Isolation**: Register/login with salted HMAC-SHA256 password hashing, 7-day HTTP-only sessions, namespaced `localStorage`, and persistent server-side JSON storage (`./data` mounted in Docker).
- **Multi-Language Support**: Full UI & voice-reply localization for Hindi, English, Hinglish, Marathi, Kannada, Tamil, Telugu, Gujarati, Bengali, Punjabi, Malayalam, and more.
- **Wispr Flow Integration**: Designed around Wispr Flow dictation into the `Bolo` box with automatic submission, plus a tactile Tap Keypad fallback.

## Run it

```bash
docker compose up
```

Then open [http://localhost:3000](http://localhost:3000). No `.env` file or secret keys are required.

## Environment variables

All environment variables are optional. Without `LLM_API_KEY`, the app uses its built-in browser rule parser and displays a `"Smart mode: key not set"` badge.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `3000` | Port the Node server listens on (`0.0.0.0`) |
| `LLM_API_KEY` | No | *(empty)* | Optional API key to enable `/api/parse` LLM mode |
| `LLM_API_URL` | No | *(empty)* | Optional LLM endpoint (`/v1/messages` or `/chat/completions`) |
| `LLM_MODEL` | No | *(empty)* | Optional model name sent to the LLM endpoint |

## Demo script (works with typing alone)

Type or dictate these lines in order into the **Bolo** box:

| # | Say or type | Expected result |
| --- | --- | --- |
| 1 | `Aaj Nashik se Pune gaya. Bhada 6500 mila, diesel 2000 aur toll 340.` | Card: Rs 6,500, Rs 2,000, Rs 340. Asks "Theek hai?" |
| 2 | `haan` | Saved. Asks about parking. |
| 3 | `Parking ke 100 rupaye.` | Says profit 4060 and total expenses 2440. |
| 4 | `Is mahine kitna kamaya?` | Income, expenses, profit for the last 30 days. |
| 5 | `Kaunsa route zyada profitable hai?` | Names the route with the highest average profit (`Mumbai to Surat` in demo data). |
| 6 | `Diesel 2200 tha` | Diesel becomes 2200. Profit becomes 3860. |
| 7 | `Bhada 3000 baaki hai` | Pending shows 3000 (plus demo pending). Profit unchanged. |
| 8 | `Woh trip delete karo` | Asks "Pakka delete karun?" Haan removes the last trip. |

## Using Wispr Flow

1. Install **Wispr Flow** on your device.
2. In Flow settings, select **Hinglish** for mixed Hindi-English speech.
3. Tap the **Bolo...** box, hold Flow's dictation button, and speak (auto-submits after 1.2s of silence).

Typing directly in the **Bolo...** box, using the **Tap keypad**, and using the **Mic button** (Web Speech API) all work on their own without Wispr Flow.

## Known limits

- The offline rule parser covers **Hindi, Hinglish, and English** (Roman text, digits, and Devanagari/Kannada digits). Other Indian scripts require optional **LLM mode** (`LLM_API_KEY`); without a key, the app prompts `"Smart mode needed for this language: key not set"` and opens the tap keypad.
- In this prototype, **"this month"** calculates totals across the **last 30 days** (including today).
- The browser **Mic button** relies on `SpeechRecognition` / `webkitSpeechRecognition`, which requires Chrome or Edge and an internet connection.

## Folder map

```text
apna-hisaab/
├── docker-compose.yml   # starts the app, maps port 3000
├── Dockerfile           # builds the image
├── .dockerignore        # keeps .env and .git out of the image
├── .gitignore           # keeps .env and node_modules out of Git
├── .env.example         # every variable, placeholder values only
├── package.json         # name, "start" script, NO dependencies
├── README.md            # how to run, demo script, env variables
├── server.js            # static server + auth (/api/register, /api/login, /api/me, /api/data) + /api/parse
└── public/
    ├── index.html       # auth overlay, language, main, dashboard, keypad & Wispr setup
    ├── style.css        # handwritten khata notebook design system
    ├── auth.js          # client-side login/register & session controller
    ├── app.js           # main screen, state machine, Wispr Flow & keypad wiring
    ├── i18n.js          # localized UI strings and reply packs across languages
    ├── parser.js        # rule-based parser (numbers, keywords, route, intents)
    ├── store.js         # per-user namespaced localStorage + server sync
    ├── replies.js       # localized reply templates & SpeechSynthesis output
    └── dashboard.js     # dashboard screen rendering
```
