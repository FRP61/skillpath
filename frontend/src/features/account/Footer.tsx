import { useState } from "react";
import { api } from "@/api/client";

const link =
  "inline-flex min-h-11 cursor-pointer items-center underline decoration-field underline-offset-4 transition-colors hover:decoration-text disabled:cursor-default disabled:no-underline";

/** Legal links, and the only way an anonymous student can erase their data. */
export function Footer() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function deleteData() {
    if (!window.confirm("Delete your goals, progress and answers for good?"))
      return;
    setBusy(true);
    setFailed(false);
    try {
      const { response } = await api.DELETE("/me");
      // 401: there was no session, so there is nothing left to delete either.
      if (response.status !== 204 && response.status !== 401)
        throw new Error(String(response.status));
      window.location.assign("/"); // a full load drops every cached answer
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <footer className="flex flex-wrap items-center gap-x-6 border-t border-line px-6 py-2 text-sm text-muted lg:px-[7vw]">
      <a className={link} href="/privacy.html">
        Privacy
      </a>
      <a className={link} href="/terms.html">
        Terms
      </a>
      <button
        type="button"
        className={link}
        disabled={busy}
        onClick={() => void deleteData()}
      >
        {busy ? "Deleting…" : "Delete my data"}
      </button>
      <span className="lg:ml-auto">
        This app uses YouTube API Services:{" "}
        <a className={link} href="https://policies.google.com/privacy">
          Google Privacy Policy
        </a>
      </span>
      {failed && (
        <span role="alert">Could not delete your data. Try again.</span>
      )}
    </footer>
  );
}
