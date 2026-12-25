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
| The admin panel | `src/app/admin/` (pages) and `src/app/api/admin/` (server routes) |
| Google Scholar sync script | `scripts/fetch_scholar.py` (run weekly by `.github/workflows/update-scholar.yml`) |

```
src/
├── app/
│   ├── page.tsx              # Home page: puts the sections together in order
│   ├── layout.tsx            # Root layout, page metadata, theme provider
│   ├── globals.css           # Global styles
│   ├── admin/                # Admin panel pages
│   └── api/admin/            # Admin server routes (load, save, upload, AI, Scholar)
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
│   └── ui/                   # Small shared building blocks
│       ├── SectionTitle.tsx
│       └── AnimatedCounter.tsx
├── contexts/ThemeContext.tsx # Dark / light theme state
├── data/                     # All site content (JSON)
└── lib/github.ts             # GitHub API helper used by admin saves on Vercel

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

## How saving works

The site reads its content from `src/data/*.json` at build time. On Vercel the server can't write files, so the admin panel commits every change to this GitHub repository through the GitHub API, and Vercel redeploys the site automatically (about a minute).

Set these in Vercel → Project → Settings → Environment Variables:

| Variable | Value |
| --- | --- |
| `GITHUB_TOKEN` | A GitHub token with write access to this repository's contents |
| `GITHUB_OWNER` | `Hirak46` |
| `GITHUB_REPO` | `Portfolio` |

---

## Google Scholar sync

```bash
pip install -r scripts/requirements.txt
python scripts/fetch_scholar.py --scholar-id YOUR_SCHOLAR_ID
```

---

**Author:** Hirak Mondal · **License:** Private / personal use
