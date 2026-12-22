import { useState } from "react";
import { api } from "@/api/client";

const link =
  "inline-flex min-h-11 items-center underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60";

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
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 px-6 py-4 text-sm text-muted">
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
      <span>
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
