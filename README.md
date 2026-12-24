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

### Lead follow-up
In Client Leads, each lead has a status (New, Contacted, Quoted, Won, Lost),
private notes and a follow-up date. Press **Save Follow-up** to save. Use the
status filter and search to find leads; overdue follow-ups are highlighted.

### Download Backup
Press **Download Backup** at the top of the admin panel to download one JSON
file with leads, applications (without CV files), jobs, announcements,
projects, subscribers, email campaigns, chatbot chats and a visitors summary.
The backup never includes secrets: no `.env` values, passwords, API keys,
unsubscribe tokens, push endpoints, or binary files (CVs/photos/videos).
Keep the backup file private because it contains client contact details.

## Notes

- Keep `.env` private — never share or upload it publicly.
- The AI chatbot answers from `Stacklivo_AI_Knowledge_Base.json`;
  edit that file to update what the bot knows.

## Announcements (popup)
Admin panel -> Announcements tab se title, text, photo/video upload ya YouTube/media URL, button text/link laga kar Active karein. Website khulte hi sab se nayi active announcement popup mein dikhegi. Announcement sirf home page par har visitor ko ek bar dikhegi; band karne ke baad dobara nahi ayegi, nayi/edited announcement phir ek bar dikhegi. Splash screen bhi sirf home page par hai. Photo/video MySQL mein save hoti hai, is liye Vercel par bhi chalegi.

## Update karna — koi data lost nahi hoga
Is package mein sab kuch hai: Visitors, Subscribers, welcome email, Web Push, aur Announcements. Kuch bhi delete nahi hota.

1. Purana server band karein.
2. Purane folder ka naam badal dein (masalan `Stacklivo-old`) — delete na karein.
3. Is zip ko saaf naye folder mein extract karein (purane folder ke upar extract na karein).
4. Purane folder se ye cheezein naye folder mein copy karein:
   - `.env`
   - `leads.json`
   - `applications.json`
   - `jobs.json`
   - `uploads` folder
   - `.git` folder (agar Git history rakhni hai, optional)
5. Naye folder mein `npm install`, phir `npm start`, browser mein Ctrl+Shift+R.

MySQL wala data (visitors, subscribers, push devices, announcements) database mein rehta hai — folder badalne se wo delete nahi hota. Server sirf `CREATE TABLE IF NOT EXISTS` chalata hai, yani jo table pehle se hai wo waisi ki waisi rehti hai, sirf nayi `announcements` table banti hai. Koi table drop ya khali nahi hoti.

### Google review button
The **Review us on Google** button appears under the home page reviews, on the
contact page, and in the footer. By default it opens a Google Maps search for
Stacklivo Solution, Bosan Road, Multan. To send visitors straight to the review
box, open Admin -> Settings, paste the exact Google Business Profile review
link, and press **Save Review Link**. Clear the field and save to return to
the default Maps search.
