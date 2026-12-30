# Stacklivo Solution — SEO Plan (On-Page Done + Off-Page Checklist)

Site: https://stacklivo-website.vercel.app
Owner: Fahad Muneer, Multan, Pakistan — WhatsApp +92 327 7800839 — fahadmuneer843@gmail.com

## On-page SEO already done in code
- Har public page (10 pages) par unique title, meta description, keywords, robots, canonical, Open Graph, Twitter card, theme-color aur geo tags (Multan).
- JSON-LD schema har page par: Organization + ProfessionalService, WebSite, Person (Fahad Muneer — founder & owner, photo founder.jpg, GitHub), WebPage; service pages par Service + BreadcrumbList; home par FAQPage (visible FAQ section ke saath match).
- Home aur About par visible line: "Fahad Muneer is the founder and owner of Stacklivo Solution, a software house based in Multan, Pakistan."
- sitemap.xml (10 pages, lastmod ke saath), robots.txt (admin/api blocked, sitemap linked), llms.txt (AI search ke liye owner intro + services + contact), manifest.json.
- Images: width/height, decoding async, neeche wali images lazy load, generic alt text theek kiye.
- Har page par ek H1, header/main/footer semantic structure, internal links tamam pages ke.

## Sachi baat (honest note)
- Google par side wali photo (Knowledge Panel) guarantee nahi hoti. Google khud decide karta hai ke kisi shakhs/company ka panel dikhana hai ya nahi. Upar wala schema + neeche wale steps is ke chances sab se zyada barha dete hain, lekin waqt lagta hai (haftay/mahine) aur panel phir bhi na aye to ye Google ka faisla hai.
- "Sab se upar" rank bhi ek din mein nahi hota. Nayi site ko Google index karne aur rank dene mein waqt lagta hai. Neeche wale steps hi asal farq dalte hain.

## Off-page checklist — Fahad ko khud karna hai

### 1. Google Search Console (sab se pehle, ~10 minute)
1. https://search.google.com/search-console kholo, apne Gmail se login karo.
2. "Add property" → URL prefix → `https://stacklivo-website.vercel.app` likho.
3. Verification ka HTML tag wala tareeqa chuno, wo tag Muse ko bhej do — head mein laga kar push kar diya jayega. (Ya Vercel DNS wala tareeqa jab apna domain ho.)
4. Verify hone ke baad left menu "Sitemaps" → `sitemap.xml` likh kar Submit karo.
5. "URL Inspection" mein home page ka URL daal kar "Request Indexing" dabao. Baaki main pages (about, web-development, mobile-app-development) ke liye bhi yehi karo.

### 2. Google Business Profile (Multan local search ke liye sab se taqatwar)
1. https://business.google.com par "Stacklivo Solution" naam se profile banao.
2. Category: "Software company" (ya "Website designer" bhi add karo).
3. Address Multan, phone +92 327 7800839, website https://stacklivo-website.vercel.app, hours Mon–Sat 9am–9pm.
4. Logo aur apni (Fahad) saaf photo upload karo, services list add karo.
5. Verification (postcard/phone/video) complete karo — baghair verify profile search mein nahi aati.
6. Har khush client se Google review mango. Reviews local rank mein bohat kaam karte hain.

### 3. Bing Webmaster Tools (5 minute)
1. https://www.bing.com/webmasters par site add karo.
2. Search Console se import kar sakte ho, ya sitemap.xml submit kar do.
3. Bing hi ChatGPT search ko bhi data deta hai, is liye AI jawabon ke liye bhi faida hai.

### 4. Social profiles — har jagah ek hi naam "Stacklivo Solution"
- Facebook Page, Instagram, LinkedIn Company Page, YouTube, X — sab par naam, logo, phone, website link aur "Founded by Fahad Muneer, Multan" ek jaisa likho.
- LinkedIn par apni personal profile mein "Founder & Owner at Stacklivo Solution" likho aur company page se link karo.
- Profile links ban jayein to Muse ko bhej do — schema ke `sameAs` mein add kar diye jayenge (abhi sirf GitHub hai, jo asal link site par mojood tha).

### 5. Directories / listings (free backlinks)
- Clutch.co, GoodFirms, DesignRush par company profile (naam, Multan, website, services).
- Pakistan software directories aur Multan business directories mein listing.
- GitHub profile README mein Stacklivo ka link aur intro.

### 6. Content aur backlinks (har haftay thora)
- Blog par har haftay 1 asal article: maslan "Multan mein business website ki qeemat", "WhatsApp chatbot kaise kaam karta hai". Har article se service page ko link karo.
- Clients ki websites ke footer mein "Website by Stacklivo Solution" link lagwao (ijazat se) — ye sab se achay backlinks hain.
- Apne projects (RYDO, RoadGuard AI, IMS waghera) ke case-study pages banao.

### 7. Apna domain (jab budget ho)
- stacklivo.com / stacklivo.pk jaisa domain le kar Vercel se connect karo. Apna domain rank aur trust dono mein vercel.app se behtar hai. Domain lag jaye to canonical/sitemap/schema ke URLs Muse update kar dega.

## Order of work
1. Search Console verify + sitemap (aaj)
2. Google Business Profile (aaj/kal)
3. Bing (usi din)
4. Social profiles ek naam se (is haftay)
5. Reviews + blog + client backlinks (lagataar)

## Local SEO update (2026-12-23)
Target searches: software house in Multan, web development company Multan, mobile app development Multan, AI services Pakistan/Multan, UI/UX design Multan, Stacklivo.
Done on site: local titles/H1s, service-page local sections with areas served, expanded FAQ, full Bosan Road address + map + areaServed + service catalog schema, 3 local blog guides, sitemap and llms.txt updated.
Fahad's steps still matter most: Search Console sitemap submit + request indexing, Google Business Profile hours/photos/services/reviews, own domain, social profiles with same name/address/phone, client reviews and backlinks.
Honest note: no one can guarantee #1 ranking or a Knowledge Panel. Competitor stacklivo.com has its own older domain; local relevance + reviews + domain + time are what move rank.

## Fresh Website SEO Process — applied 2026-12-30
Code side done: 13 public pages unique title/meta/canonical/robots/OG/Twitter/theme; one H1 + semantic landmarks; image alt/width/height/lazy (hero eager); internal links, no broken local links found; sitemap.xml 13 URLs lastmod 2026-12-30 (admin/account/404/thank-you excluded — no thank-you page by owner's choice); robots.txt blocks admin/account/api/404 and links sitemap; llms.txt owner/services/contact; JSON-LD Organization/ProfessionalService + Person owner + WebSite + WebPage on all 13, Service+Breadcrumb on 4 service pages, Breadcrumb elsewhere, FAQPage matching visible home FAQ; scripts deferred; static asset cache headers on Vercel (compression is automatic on Vercel); 404 recursion bug fixed.
Honest note: ranking, Knowledge Panel/side photo and AI answers are Google's decision — no guarantee. Indexing takes days to weeks. Competitor stacklivo.com sits on its own older domain while this site is on a free vercel.app subdomain; own domain is the biggest single lever.

### Off-page steps in exact order (Fahad)
1. Search Console: verify property https://stacklivo-website.vercel.app, resubmit sitemap.xml, URL Inspection > Request Indexing for home, about, web-development, mobile-app-development, ai-solutions.
2. Google Business Profile: website link, hours, logo + founder photo, services, then ask every happy client for a Google review.
3. Bing Webmaster Tools: import from Search Console or submit sitemap.
4. Social profiles: one name "Stacklivo Solution" + same logo/phone/website on Facebook, Instagram, LinkedIn; send real links to add to schema sameAs.
5. Directories: Clutch, GoodFirms, DesignRush, Pakistan/Multan business listings.
6. Weekly blog article linked to a service page; client footer backlinks "Website by Stacklivo Solution" with permission.
7. Own domain (stacklivo.pk or similar) connected to Vercel; then canonical/sitemap/schema URLs get updated.
8. Add GA4 measurement ID in Admin > Settings (setup already in code) to measure traffic.
