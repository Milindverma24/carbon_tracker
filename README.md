<p align="center">
  <img src="https://res.cloudinary.com/dngurjsdw/image/upload/v1783233674/carbon_tracker_ojorhq.png" alt="CarbonMitra logo" width="72" />
</p>

<h1 align="center">CarbonMitra</h1>

<p align="center">
  Log your commute, meals, electricity and shopping. See the carbon in kilograms, find where most of it comes from, and earn points for every kilogram you avoid.
</p>

<p align="center">
  <a href="https://carbon-tracker-nine-mu.vercel.app"><strong>Open the live site</strong></a>
  &nbsp;·&nbsp;
  <a href="#try-it-without-signing-up">Try the demo</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white" alt="Java 17" />
  <img src="https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot 3.5" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/License-MIT-2F8F5B?style=flat-square" alt="MIT licence" />
</p>

<p align="center">
  <img src="docs/screenshots/landing-hero.jpg" alt="CarbonMitra landing page: a photo of commuters boarding a metro train, with the headline 'Your day, measured in carbon.'" width="100%" />
</p>

---

## What it does

CarbonMitra is a carbon footprint tracker built for everyday life in India. Each entry (a metro ride, a vegetarian thali, six units of electricity) is multiplied by an emission factor and added to your day. Over time you see which habits weigh the most, set reduction goals, and collect points, levels and badges for the lower-carbon choices you make.

It is a full-stack app: a React frontend on Vercel and a Spring Boot API on Render, with PostgreSQL (Neon), Redis (Upstash), email through Resend and an optional AI assistant through Cohere.

## Try it without signing up

Press **Try the demo** on the [live site](https://carbon-tracker-nine-mu.vercel.app) (on the home page or the sign-in page). You get your own account straight away, already filled in:

- a month of entries: metro and car commutes, meals, electricity and weekend shopping
- a live streak, badges and a level
- one finished goal and one in progress
- a team of three teammates, so the organization page has something to show

You can log, delete and explore everything a normal account can. Each visitor gets a separate copy, so nobody sees anyone else's changes.

What's different about a demo account:

- It can't be signed in to again, has no email address and never gets email.
- Profile photos are turned off.
- It only appears on its own leaderboard, never on anyone else's.
- It's deleted, with all its data, 24 hours after it was opened.

**Create your own account** in the yellow bar ends the demo and opens sign-up. The free server sleeps when idle, so the first demo of the day can take up to a minute to start.

<p align="center">
  <img src="docs/screenshots/demo-team.jpg" alt="Organization page in a demo account: the yellow demo bar at the top, total and per-member emissions, and four demo members" width="100%" />
</p>

## A tour of the app

### Landing page

The hero cycles through four photos of an ordinary weekday (the metro to work, the office, the ride home, power at home). Below it, a commute calculator you fill in as a sentence compares every way of making the same trip.

<p align="center">
  <img src="docs/screenshots/commute-calculator.jpg" alt="Commute calculator: 'I travel 12 km each way, 5 days a week, by petrol car' with a yearly total of 1,037 kg CO2e and a comparison against diesel, electric, bus, metro and cycling" width="100%" />
</p>

<p align="center">
  <img src="docs/screenshots/landing-rewards.jpg" alt="Rewards section of the landing page: a photo of hands planting a sapling, the three ways to earn points, and the seven level illustrations from seedling to old-growth forest" width="100%" />
</p>

### Signing in

Email and password, or Google. Password reset links are emailed and expire after 15 minutes. Anyone who just wants to look around can open the demo from here.

<p align="center">
  <img src="docs/screenshots/sign-in.jpg" alt="Sign-in page with a photo of a metro line above a tree-lined street, and a 'Just looking? Try the demo' section under the form" width="100%" />
</p>

### Overview

Today's total against a typical day, the last seven days, your level and streak, this week's challenges, where your footprint comes from, your current goal, and tips based on your biggest category.

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Overview page with today's 6.1 kg, a seven-day bar chart, level Sprout with 264 points, category split, current goal and recent entries" width="100%" />
</p>

### Logging and planning

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/log-activity.png" alt="Log activity page with a form for a new entry and the history grouped by day" /></td>
    <td width="50%"><img src="docs/screenshots/route-planner.jpg" alt="Route planner with a map of India and from/to fields" /></td>
  </tr>
  <tr>
    <td><strong>Log activity.</strong> Pick a category and an activity, enter how much, and see the CO₂e before you save. Entries can be added for the last 7 days.</td>
    <td><strong>Route planner.</strong> Find a route on OpenStreetMap, compare the footprint of each way to travel it, and log the trip in one step.</td>
  </tr>
</table>

### Progress

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/rewards.png" alt="Rewards page with level, points breakdown, weekly challenges, earned badges and badges still to earn" /></td>
    <td width="50%"><img src="docs/screenshots/goals.png" alt="Goals page with a new goal form and an active goal showing 8.9 kg saved of 25 kg" /></td>
  </tr>
  <tr>
    <td><strong>Rewards.</strong> Points, the seven levels, weekly challenges and 16 badges, each showing how close you are.</td>
    <td><strong>Goals.</strong> Set a target for a week, two weeks or a month, and see whether you're on track to reach it.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/analytics.png" alt="Analytics page with totals, a 30-day daily footprint chart, category bars and biggest sources" /></td>
    <td width="50%"><img src="docs/screenshots/leaderboard.png" alt="Leaderboard ranked by points with week, month and all-time views" /></td>
  </tr>
  <tr>
    <td><strong>Analytics.</strong> The last 30 days day by day, split by category, with your biggest single sources.</td>
    <td><strong>Leaderboard.</strong> Weekly, monthly and all-time rankings. Other people's names are partly hidden.</td>
  </tr>
</table>

### Organizations, admin and the assistant

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/organization.png" alt="Organization page with combined emissions, average per member, join ID and member list" /></td>
    <td width="33%"><img src="docs/screenshots/admin.png" alt="Admin page with tabs for users, organizations and emission factors" /></td>
    <td width="33%"><img src="docs/screenshots/assistant.png" alt="The footprint assistant chat panel open on the overview page" /></td>
  </tr>
  <tr>
    <td><strong>Organizations.</strong> Offices, colleges and housing societies share one footprint. Members join with an ID.</td>
    <td><strong>Admin.</strong> Manage users and organizations, and edit emission factors without a redeploy.</td>
    <td><strong>Assistant.</strong> Ask for practical ways to cut your footprint. Powered by Cohere, and optional.</td>
  </tr>
</table>

### On a phone

<p align="center">
  <img src="docs/screenshots/mobile-landing.jpg" alt="Landing page on a phone" width="260" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-dashboard.png" alt="Overview page on a phone" width="260" />
</p>

### Emails

Welcome, password reset, streak reminder, Sunday weekly summary and new-badge emails all share one layout. Open the `.html` files in [docs/email-previews](docs/email-previews) to see them in a browser.

<table>
  <tr>
    <td width="33%"><img src="docs/email-previews/welcome.png" alt="Welcome email" /></td>
    <td width="33%"><img src="docs/email-previews/digest.png" alt="Weekly summary email" /></td>
    <td width="33%"><img src="docs/email-previews/badges.png" alt="New badge email" /></td>
  </tr>
</table>

---

## Rewards

| Earned for | Points |
| :--- | ---: |
| Each kg of CO₂e avoided | 5 |
| Each day with at least one entry | 10 |
| Each goal completed | 100 |
| Each badge | 20 to 250, by tier |

**CO₂e avoided** is the quantity × (reference factor − factor of what you chose). The references are a petrol car for travel, grid power for electricity and a meat meal for food. Logging less doesn't earn points on its own, so the score reflects real choices rather than gaps in the log.

**Levels:** Seedling (0), Sprout (200), Sapling (500), Young tree (1,000), Grove (2,000), Woodland (4,000), Old-growth forest (7,500).

To keep it fair, each entry has a sensible maximum (for example 2,000 km of bus), there are at most 50 entries a day, and entries can only be dated within the last 7 days.

## Design

- **Photography first.** Real-looking photos of Indian streets, metros, offices and farmland, shown at full colour. The site only darkens them where text sits on top.
- **Type.** Headings are set in [Anek Latin](https://fonts.google.com/specimen/Anek+Latin) by Ek Type, a type foundry in India, at a semi-condensed width; body text is Hanken Grotesk.
- **Colour.** Deep forest green for actions, turmeric yellow only for points and rewards, and one colour per category (transport, electricity, food, shopping) used consistently across charts and lists.
- **Accessible by default.** Visible keyboard focus, labelled form fields, and animation that stops for anyone who asks their device for reduced motion.
- **Fast images.** Photos are served as WebP at two or three widths, so a phone downloads a 30–120 KB file instead of a 250–480 KB JPEG. Only the first hero photo loads with the page; each later one downloads just before it's shown. Photos further down load as you scroll. The first screen went from about 1.9 MB of images to about 180 KB.

All photos and the level illustrations live in [`frontend/public/media`](frontend/public/media). To change one, replace the original (`hero.jpg`, `levels/level-3.png` and so on) and run:

```bash
cd frontend && npm run images
```

That rebuilds the WebP copies using the widths in [`src/lib/media-widths.json`](frontend/src/lib/media-widths.json). Commit the new `.webp` files along with the original. A missing file is skipped rather than shown broken.

## How it's built

```
 React + Vite (Vercel)  ──HTTPS/JSON──▶  Spring Boot API (Render)  ──JPA──▶  PostgreSQL (Neon)
                                                │
                                                ├──▶  Redis (Upstash): token revocation, rate limits, cache
                                                ├──▶  Resend: email
                                                ├──▶  Cloudinary: profile photos
                                                └──▶  Cohere: AI assistant (optional)
```

| Part | Technology |
| :--- | :--- |
| Frontend | React 18, Vite 6, React Router 7, Tailwind CSS, Recharts, Leaflet, Lucide icons |
| Backend | Java 17, Spring Boot 3.5, Spring Security 6, Spring Data JPA, Flyway, Maven |
| Data | PostgreSQL with Flyway migrations, Redis |
| Sign-in | JWT access and refresh tokens, Google OAuth2, BCrypt |
| Email | Resend HTTP API, with HTML templates in `service/email` |
| Maps | OpenStreetMap tiles, Nominatim geocoding, OSRM routing |
| API docs | OpenAPI 3 with Swagger UI (SpringDoc) |

<details>
<summary>Folder structure</summary>

```
carbon_track/
├── backend/
│   ├── src/main/java/com/carbontrack/
│   │   ├── config/        App, Redis, async and OpenAPI configuration
│   │   ├── controller/    REST endpoints
│   │   ├── dto/           Request and response objects
│   │   ├── entity/        JPA entities
│   │   ├── event/         Application events (activity logged, photo uploaded)
│   │   ├── exception/     Error types and the global JSON error handler
│   │   ├── listener/      After-commit listeners (badges, goals, photo upload)
│   │   ├── repository/    Spring Data repositories
│   │   ├── security/      JWT, OAuth2, rate limiting, Spring Security config
│   │   └── service/       Business logic, rewards and email templates
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/  Flyway SQL migrations
│   └── pom.xml
├── frontend/
│   ├── public/media/      Photos and level illustrations (originals + WebP copies)
│   ├── scripts/           optimize-images.mjs (npm run images)
│   ├── src/
│   │   ├── components/    Layout, UI kit, media helpers, assistant
│   │   ├── context/       Auth and rewards state
│   │   ├── lib/           Formatting, activities, rewards, map loader
│   │   ├── pages/         One file per screen
│   │   └── services/      Axios client with token refresh
│   ├── vercel.json        SPA routing and security headers
│   └── package.json
├── docs/                  Screenshots and email previews used in this README
├── .env.example           Template for backend settings
├── SECURITY.md
└── README.md
```
</details>

---

## Run it locally

You need Java 17+, Node.js 20+, Maven, PostgreSQL 14+ and Redis. Docker is the quickest way to get the last two:

```bash
docker run -d --name cm-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=carbonmitra -p 5432:5432 postgres:16
docker run -d --name cm-redis -p 6379:6379 redis:7
```

**1. Clone and configure**

```bash
git clone https://github.com/Milindverma24/carbon_tracker.git
cd carbon_tracker
cp .env.example backend/.env
```

Fill in `backend/.env`. For a local run you need the database and Redis settings, a `JWT_SECRET` (`openssl rand -base64 48`), and values for `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; any placeholder such as `unused` works if you don't need Google sign-in. Email, profile photos and the assistant switch themselves off when their keys are missing.

**2. Start the API**

```bash
cd backend
mvn spring-boot:run
```

Flyway creates the tables on first start. The API runs on http://localhost:8080, with interactive docs at http://localhost:8080/swagger-ui.html.

**3. Start the frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

**4. Run the tests**

```bash
cd backend && mvn test
cd frontend && npm run build
```

### Settings

| Variable | What it's for |
| :--- | :--- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection |
| `FLYWAY_URL` | Direct (non-pooled) JDBC URL for migrations, needed with Neon's pooler |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_SSL_ENABLED` | Redis; set SSL to `true` for Upstash. Or one `SPRING_DATA_REDIS_URL` |
| `SLOW_LOG_MS` | Optional. Log calls slower than this many milliseconds (default 500) |
| `JWT_SECRET` | Base64 signing key of 32+ bytes: `openssl rand -base64 48` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_FROM_NAME` | Email sending |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Profile photo storage |
| `COHERE_API_KEY`, `COHERE_MODEL` | Optional AI assistant; model defaults to `command-a-03-2025` |
| `FRONTEND_URL` | Allowed frontend origin(s) for CORS, Google sign-in and email links. Comma-separate several; the first is used in emails |
| `API_DOCS_ENABLED` | Set to `false` in production to hide Swagger UI (default `true`) |
| `APP_TIMEZONE` | Time zone for scheduled emails and goal checks (default `Asia/Kolkata`) |
| `DAILY_BASELINE_KG` | The "typical day" that goal savings are measured against (default `15`) |
| `VITE_API_URL` | Frontend only: the API's address |

---

## Deploying

**API on Render.** Create a Web Service with root directory `backend`, build command `mvn clean package -DskipTests` and start command `java -jar target/carbontrack-backend-0.0.1-SNAPSHOT.jar`. Add the settings above in the Environment tab, and set `API_DOCS_ENABLED=false`.

**Frontend on Vercel.** Import the repository with root directory `frontend` and set `VITE_API_URL` to your Render URL. `vercel.json` handles routing and adds the security headers. If the API isn't on an `onrender.com` address, add its origin to `connect-src` in the Content-Security-Policy in `vercel.json`.

**Database on Neon.** Use the pooled host for `DB_HOST` and the direct endpoint for `FLYWAY_URL`. Migrations run on startup.

**Redis on Upstash.** Copy the host, port and password, and set `REDIS_SSL_ENABLED=true`. Or set a single `SPRING_DATA_REDIS_URL` to the `rediss://default:<password>@<host>:6379` address Upstash shows; it takes the place of the four settings. Upstash deletes free databases that go unused for a while. The app keeps working without Redis (see SECURITY.md), and the log says `Redis is unreachable` once when that happens.

**Email on Resend.** Verify a sending domain and set `RESEND_FROM_EMAIL` to an address on it. The default `onboarding@resend.dev` sender only delivers to the Resend account owner.

**Google sign-in.** In Google Cloud Console, add your Render URL as an authorised JavaScript origin and `https://<your-api>.onrender.com/login/oauth2/code/google` as an authorised redirect URI.

---

## Security

The main protections, in brief. [SECURITY.md](SECURITY.md) has the full list and how to report a problem.

- **Passwords** are hashed with BCrypt and must be 8 to 72 characters.
- **Sign-in tokens:**
  - Access tokens last 15 minutes and refresh tokens 7 days.
  - Each token is typed, so a refresh token can't be used as an access token, and refresh tokens are rotated on every use.
  - Signing out revokes both tokens in Redis.
- **Rate limits** apply to sign-in (per IP address and per account), registration, password reset emails (per address), demo accounts and the AI assistant.
- **Sign-up** can only make individual or organization-admin accounts. Admin accounts can't be self-registered.
- **Demo accounts** have no password or real email address, stay off other people's leaderboards and are deleted after 24 hours.
- **Access control:** admin and organization endpoints check roles, and users can only change their own entries.
- **Browser protections:** a strict Content-Security-Policy, HSTS, `X-Frame-Options: DENY` and a CORS allow-list.
- **Google sign-in** returns tokens in the URL fragment, so they never reach a server log.
- **Internals:** only `/actuator/health` and `/actuator/info` are public.

---

## License

MIT. See [LICENSE](LICENSE).

## Author

**Milind Verma** · [GitHub](https://github.com/Milindverma24) · [LinkedIn](https://www.linkedin.com/in/milind-verma-8aa10a308/)
