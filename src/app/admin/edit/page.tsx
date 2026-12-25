import { redirect } from "next/navigation";

/** The old editor address now opens the admin panel. */
export default function OldEditPage() {
  redirect("/admin");
}
