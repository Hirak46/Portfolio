# Academic Portfolio — Hirak Mondal

A responsive academic portfolio built with Next.js, TypeScript, Tailwind CSS and Framer Motion, deployed on Vercel, with an admin panel for editing content.

**Live:** [hirak.vercel.app](https://hirak.vercel.app) · **Admin:** [hirak.vercel.app/admin](https://hirak.vercel.app/admin)

---

## Where things live

| I want to change… | Look in |
| --- | --- |
| My name, bio, education, skills, experience, awards, references, manuscripts under review | `src/data/profile.json` (or the admin panel) |
| Publications | `src/data/publications.json` |
| Projects | `src/data/projects.json` |
| Profile photo and other images | `public/images/` |
| The downloadable CV | `public/cv/` (the file in use is `cvPath` in `profile.json`) |
| How a section of the site looks | `src/components/sections/` |
| The navigation bar | `src/components/layout/Navigation.tsx` |
| The admin panel's screens | `src/components/admin/` (one entry per page in `sections.tsx`) |
| What the admin can save, upload and ask the AI | `src/app/api/admin/` (routes) and `src/lib/server/` |
| The content's shape and the checks before publishing | `src/lib/content/` |
| Google Scholar sync script | `scripts/fetch_scholar.py` (run weekly by `.github/workflows/update-scholar.yml`) |

```
src/
├── app/
│   ├── page.tsx              # Home page: puts the sections together in order
│   ├── layout.tsx            # Root layout, page metadata, theme provider
│   ├── globals.css           # Global styles
│   ├── admin/                # /admin page (renders the admin panel)
│   └── api/admin/            # Admin server routes
│       ├── login, logout, session   # sign-in
│       ├── content           #   load and publish all content
│       ├── upload/part, upload/complete  # photo and CV uploads
│       ├── files             #   list and delete images and CVs
│       ├── ai                #   AI assistant
│       ├── scholar           #   Google Scholar numbers
│       └── status, deploy-status    # health checks, publish progress
├── components/
│   ├── sections/             # One file per section of the public site
│   │   ├── Hero.tsx          #   Landing section, photo and stats
│   │   ├── Publications.tsx  #   Publications + manuscripts under review
│   │   ├── Projects.tsx
│   │   ├── About.tsx         #   Bio, interests, education, skills
│   │   ├── Experience.tsx    #   Work, reviewing, awards, memberships, references
│   │   └── Contact.tsx
│   ├── layout/
│   │   └── Navigation.tsx    # Top navigation bar and theme switch
│   ├── admin/                # The admin panel
│   │   ├── AdminApp.tsx      #   Sign-in, sidebar, undo, Review & publish
│   │   ├── sections.tsx      #   Every editable page and its fields
│   │   ├── fields.tsx        #   Form fields and list editors
│   │   └── panels/           #   Overview, Publications, AI assistant, Media, Scholar, JSON
│   └── ui/                   # Small shared building blocks
│       ├── SectionTitle.tsx
│       └── AnimatedCounter.tsx
├── contexts/ThemeContext.tsx # Dark / light theme state
├── data/                     # All site content (JSON)
├── lib/
│   ├── content/              # Content types, validation, AI edit operations
│   └── server/               # Admin server code: sign-in, GitHub, storage, AI
└── middleware.ts             # Requires an admin session for /api/admin/*

public/
├── images/                   # Photos (Hirak.png is the hero photo)
├── cv/                       # Downloadable CV PDF
└── favicon.svg

scripts/
├── fetch_scholar.py          # Fetch Google Scholar stats and publications
├── verify_setup.py           # Check the project files are in place
└── requirements.txt          # Python packages for the scripts
```

---

## Run it locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

---

## Admin panel

Open `/admin` and sign in. Every part of the site has its own page: profile and photo, stats and Google Scholar sync, interests, education (with thesis papers), skills, social links, publications, manuscripts under review, projects, work experience, awards, reviewing, memberships, certifications, volunteer work and references. There's also an AI assistant, a photo and CV library, and a JSON editor for anything else.

Edits stay in your browser (with undo) until you press **Review & publish**, which shows every change and checks that the content is still valid before saving. Uploading a new photo or CV puts it live straight away.

### How saving works

The site reads its content from `src/data/*.json` at build time. On Vercel the server can't write files, so the admin panel commits each change to this GitHub repository through the GitHub API and Vercel redeploys (about a minute). Uploads are sent in 3 MB pieces, so files up to 20 MB work despite Vercel's 4.5 MB request limit, and big photos are resized in the browser first. On a Vercel preview deployment, saves go to that preview's own branch. Running `npm run dev` on your computer without `GITHUB_TOKEN` saves straight to the local files.

### Settings (Vercel → Project → Settings → Environment Variables)

| Variable | Needed for | Value |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Signing in | Your admin password. Until it's set, the old built-in password works and the panel shows a warning. |
| `GITHUB_TOKEN` | Saving and uploads | A GitHub token with **Contents: Read and write** on this repository (add **Deployments: Read** to see publish progress). |
| `GITHUB_OWNER` / `GITHUB_REPO` | Saving and uploads | `Hirak46` / `Portfolio` |
| `ANTHROPIC_API_KEY` | AI assistant | An API key from the Claude Console (platform.claude.com). |
| `ANTHROPIC_MODEL` | Optional | Overrides the assistant's model (default `claude-opus-5-6`). |
| `ADMIN_SESSION_SECRET` | Optional | Extra secret for signing admin sessions. |

After changing a variable, redeploy so it takes effect.

---

## Google Scholar sync

```bash
pip install -r scripts/requirements.txt
python scripts/fetch_scholar.py --scholar-id YOUR_SCHOLAR_ID
```

---

**Author:** Hirak Mondal · **License:** Private / personal use
