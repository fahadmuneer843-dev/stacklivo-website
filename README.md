# Stacklivo Solution — Website

Company website with AI chatbot (Gemini), contact form with lead capture,
and a password-protected admin panel for viewing inquiries.

## Setup

1. Install Node.js (v18 or newer).
2. In this folder, run:

       npm install

3. Create a `.env` file (copy `.env.example`) and fill in:

       PORT=5000
       GEMINI_API_KEY=your-gemini-api-key
       GEMINI_MODEL=gemini-3.5-flash-lite
       ADMIN_PASSWORD=choose-a-strong-password
       ALLOWED_ORIGINS=https://your-domain.com

   - `GEMINI_API_KEY`: get one free from Google AI Studio (aistudio.google.com).
   - `ADMIN_PASSWORD`: required — the server will not start without it.
     This is the password for the admin panel.
   - `ALLOWED_ORIGINS`: your live domain. Localhost works without it.

4. Start the server:

       npm start

5. Open http://localhost:5000

## Admin panel

Open `/admin.html` and log in with your `ADMIN_PASSWORD` to view and
delete contact-form inquiries. Leads are stored in `leads.json`.

## Notes

- Keep `.env` private — never share or upload it publicly.
- The AI chatbot answers from `Stacklivo_AI_Knowledge_Base.json`;
  edit that file to update what the bot knows.
