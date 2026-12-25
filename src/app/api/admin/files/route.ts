import { NextRequest } from "next/server";
import { fail, loadContent, ok } from "@/lib/server/content";
import { CV_DIR, IMAGE_DIR, publicUrl, repoPathFromUrl } from "@/lib/server/files";
import { commit, listFiles } from "@/lib/server/store";

export const dynamic = "force-dynamic";

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)$/i;

/** List the images and CVs, marking the ones the site uses. */
export async function GET() {
  try {
    const [images, cvs, { bundle }] = await Promise.all([
      listFiles(IMAGE_DIR),
      listFiles(CV_DIR),
      loadContent(),
    ]);
    const inUse = new Map<string, string>();
    if (bundle.profile.photo) inUse.set(bundle.profile.photo, "Profile photo");
    if (bundle.profile.cvPath) inUse.set(bundle.profile.cvPath, "Download CV button");
    const describe = (f: { name: string; path: string; size: number }) => ({
      ...f,
      url: publicUrl(f.path),
      usedFor: inUse.get(publicUrl(f.path)) || null,
    });
    return ok({
      images: images.filter((f) => IMAGE_EXT.test(f.name)).map(describe),
      cvs: cvs.filter((f) => /\.pdf$/i.test(f.name)).map(describe),
    });
  } catch (e) {
    return fail(e);
  }
}

/** Delete an image or CV that the site doesn't use. */
export async function DELETE(request: NextRequest) {
  try {
    const { url } = await request.json();
    const repoPath = repoPathFromUrl(String(url || ""));
    if (!repoPath) return fail(new Error("Only files in images/ or cv/ can be deleted"), 400);
    const { bundle } = await loadContent();
    if (bundle.profile.photo === url || bundle.profile.cvPath === url) {
      return fail(
        new Error("The site uses this file. Choose another one first, then delete it."),
        409,
      );
    }
    const result = await commit([{ path: repoPath, remove: true }], `Delete ${repoPath} (admin panel)`);
    return ok({ commit: result.commit });
  } catch (e) {
    return fail(e);
  }
}
