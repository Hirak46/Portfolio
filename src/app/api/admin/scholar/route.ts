import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/server/content";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DEFAULT_SCHOLAR_ID = "YEANndoAAAAJ";

interface ScholarStats {
  totalCitations: number;
  citationsSince2021: number;
  hIndex: number;
  hIndexSince2021: number;
  i10Index: number;
  i10IndexSince2021: number;
  lastUpdated: string;
}

interface ScholarPublication {
  title: string;
  authors: string;
  venue: string;
  year: number;
  citations: number;
  link: string;
}

/**
 * Read the public Google Scholar profile and return the numbers. Nothing is
 * saved here: the admin panel shows what changed and you choose what to keep.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const scholarId = String(body.scholarId || DEFAULT_SCHOLAR_ID).replace(/[^\w-]/g, "");
    const data = await fetchScholarProfile(scholarId);
    if (data.stats.totalCitations === 0 && data.publications.length === 0) {
      return fail(
        new Error(
          "Google Scholar didn't return the profile. Google often blocks requests from servers; try again later or enter the numbers by hand.",
        ),
        422,
      );
    }
    return ok({ scholarId, ...data });
  } catch (e) {
    return fail(e);
  }
}

async function fetchScholarProfile(scholarId: string): Promise<{
  stats: ScholarStats;
  publications: ScholarPublication[];
  name: string;
}> {
  const url = `https://scholar.google.com/citations?user=${scholarId}&hl=en&cstart=0&pagesize=100`;

  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.5",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Google Scholar page: ${response.status}`);
  }

  const html = await response.text();

  // Parse citation stats from the table
  // Google Scholar stats table has class "gsc_rsb_std"
  const statsRegex = /<td\s+class="gsc_rsb_std"[^>]*>(\d+)<\/td>/g;
  const statsMatches: number[] = [];
  let match;
  while ((match = statsRegex.exec(html)) !== null) {
    statsMatches.push(parseInt(match[1], 10));
  }

  // Stats table layout: [citationsAll, citationsSince, hIndexAll, hIndexSince, i10All, i10Since]
  const stats: ScholarStats = {
    totalCitations: statsMatches[0] || 0,
    citationsSince2021: statsMatches[1] || 0,
    hIndex: statsMatches[2] || 0,
    hIndexSince2021: statsMatches[3] || 0,
    i10Index: statsMatches[4] || 0,
    i10IndexSince2021: statsMatches[5] || 0,
    lastUpdated: new Date().toISOString().split("T")[0],
  };

  // Parse author name
  const nameMatch = html.match(/<div\s+id="gsc_prf_in"[^>]*>([^<]+)<\/div>/);
  const name = nameMatch ? nameMatch[1].trim() : "";

  // Parse publications
  const publications: ScholarPublication[] = [];
  const pubRegex =
    /<tr\s+class="gsc_a_tr"[^>]*>[\s\S]*?<a[^>]*class="gsc_a_at"[^>]*href="([^"]*)"[^>]*>([^<]+)<\/a>[\s\S]*?<div\s+class="gs_gray">([^<]*)<\/div>[\s\S]*?<div\s+class="gs_gray">([^<]*)<\/div>[\s\S]*?<a[^>]*class="gsc_a_ac[^"]*"[^>]*>(\d*)<\/a>[\s\S]*?<span[^>]*class="gsc_a_h[^"]*"[^>]*>(\d*)<\/span>/g;

  while ((match = pubRegex.exec(html)) !== null) {
    publications.push({
      link: match[1] ? `https://scholar.google.com${match[1]}` : "",
      title: decodeHtmlEntities(match[2].trim()),
      authors: decodeHtmlEntities(match[3].trim()),
      venue: decodeHtmlEntities(match[4].trim()),
      citations: match[5] ? parseInt(match[5], 10) : 0,
      year: match[6] ? parseInt(match[6], 10) : 0,
    });
  }

  // Fallback: try simpler pub parsing if regex didn't match
  if (publications.length === 0) {
    const simplePubRegex = /<a[^>]*class="gsc_a_at"[^>]*>([^<]+)<\/a>/g;
    const pubTitles: string[] = [];
    while ((match = simplePubRegex.exec(html)) !== null) {
      pubTitles.push(decodeHtmlEntities(match[1].trim()));
    }

    // Try to extract citation counts
    const citRegex = /<a[^>]*class="gsc_a_ac\s*gs_ibl"[^>]*>(\d*)<\/a>/g;
    const citCounts: number[] = [];
    while ((match = citRegex.exec(html)) !== null) {
      citCounts.push(match[1] ? parseInt(match[1], 10) : 0);
    }

    // Try to extract years
    const yearRegex =
      /<span[^>]*class="gsc_a_h\s*gsc_a_hc\s*gs_ibl"[^>]*>(\d*)<\/span>/g;
    const years: number[] = [];
    while ((match = yearRegex.exec(html)) !== null) {
      years.push(match[1] ? parseInt(match[1], 10) : 0);
    }

    for (let i = 0; i < pubTitles.length; i++) {
      publications.push({
        title: pubTitles[i],
        authors: "",
        venue: "",
        citations: citCounts[i] || 0,
        year: years[i] || 0,
        link: "",
      });
    }
  }

  return { stats, publications, name };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&hellip;/g, "…")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
}
