import { useRef, useState } from "react";
import { api } from "@/api/client";
import type { components } from "@/api/schema";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { ResultHeading } from "@/components/ui/result-heading";
import { useRequest } from "@/features/session/useRequest";

type PassportLink = components["schemas"]["PassportLink"];

const invalidName =
  "Use up to 60 characters, without hidden ones. Some emoji contain them.";
const noSession =
  "This browser is no longer connected to your progress. Reload the page and try again.";

/** The server's rule: at most 60 characters, no control or direction characters. */
const fits = (name: string) =>
  Array.from(name).length <= 60 && !/\p{C}/u.test(name);

/**
 * The public link to the student's proven skills. The API cannot say whether a link exists,
 * so nothing here claims that it does not. The token lives only in this state.
 */
export function SharePassport() {
  // No new session: a new student has nothing to share.
  const { busy, send } = useRequest({ newSession: false });
  const [link, setLink] = useState<PassportLink>();
  const [revoked, setRevoked] = useState(false);
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState<boolean>();
  const nameField = useRef<HTMLInputElement>(null);
  const linkField = useRef<HTMLInputElement>(null);
  const address = link && window.location.origin + "/p/" + link.token;

  function rejectName() {
    setInvalid(true);
    nameField.current?.focus();
  }

  function save() {
    if (busy) return;
    setError(undefined);
    const text = name.trim();
    if (!fits(text)) return rejectName();
    // Before the link is here, a saved name is unknown: an empty field must not erase it.
    const body = link || text ? { name: text } : {};
    void send(
      (signal) => api.POST("/me/passport", { body, signal }),
      (result) => {
        if (result?.data) {
          if (result.data.token !== link?.token) setCopied(undefined);
          setLink(result.data);
          setName(result.data.name ?? "");
          setRevoked(false);
        } else if (result?.response.status === 422) rejectName();
        else if (result?.response.status === 401) setError(noSession);
        else
          setError(
            link
              ? "Couldn’t save the name. Check your connection and try again."
              : "Couldn’t get your link. Check your connection and try again.",
          );
      },
    );
  }

  function revoke() {
    if (
      busy ||
      !window.confirm(
        "Revoke this link? It stops working for everyone who has it. A new link will have a different address.",
      )
    )
      return;
    setError(undefined);
    void send(
      (signal) => api.DELETE("/me/passport", { signal }),
      (result) => {
        if (result?.response.status === 204) {
          setLink(undefined);
          setRevoked(true);
          setName("");
          setInvalid(false);
          setCopied(undefined);
        } else if (result?.response.status === 401) setError(noSession);
        else
          setError(
            "Couldn’t revoke the link, so it may still work. Check your connection and try again.",
          );
      },
    );
  }

  async function copy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      if (linkField.current?.value === address) setCopied(true);
    } catch {
      // Not allowed or not available: leave the link selected for a manual copy.
      if (linkField.current?.value !== address) return;
      setCopied(false);
      linkField.current.focus();
      linkField.current.select();
    }
  }

  return (
    <section className="mt-12 space-y-6 border-t border-line pt-8 *:max-w-2xl">
      <div className="space-y-3">
        <h2 className="text-2xl tracking-tight">Skill passport</h2>
        <p>A public page with the skills you proved in a quiz or practice.</p>
        <p id="passport-visible" className="text-muted">
          Anyone with the link can see the name you choose (optional), your goal
          texts, the skills you proved with the date and quiz score, a mark for
          passed practice, your level and XP, until you revoke the link or
          delete your data. Do not put personal details into a goal you share.
        </p>
      </div>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <label htmlFor="passport-name" className="block text-muted">
          Name on the page (optional)
        </label>
        <Input
          ref={nameField}
          id="passport-name"
          dir="auto"
          autoComplete="off"
          value={name}
          readOnly={busy}
          aria-invalid={invalid}
          aria-describedby="passport-name-help"
          onChange={(event) => {
            setName(event.target.value);
            setInvalid(false);
          }}
        />
        <p id="passport-name-help" className="text-sm text-muted">
          {link
            ? "Up to 60 characters. Save an empty field to remove the name."
            : "Up to 60 characters. If your link already has a name, an empty field keeps it."}
        </p>
        {invalid && <ErrorMessage>{invalidName}</ErrorMessage>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-3">
          {/* Not `disabled`: the browser would drop the focus while it is busy. */}
          <Button
            type="submit"
            variant="secondary"
            aria-disabled={busy}
            aria-describedby="passport-visible"
          >
            {link ? "Save name" : "Get my link"}
          </Button>
          {!link && (
            <p className="text-sm text-muted">
              If you already have a link, you get the same one.
            </p>
          )}
        </div>
      </form>
      {busy && <Loading>One moment…</Loading>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {/* In the page before the link comes, so that its title is announced. */}
      <div aria-live="polite" className="space-y-2 empty:sr-only">
        {link && (
          <>
            <ResultHeading key="link">Your link is ready</ResultHeading>
            <p className="wrap-anywhere text-muted">
              {link.name ? (
                <>
                  Name on the page: <bdi className="text-text">{link.name}</bdi>
                </>
              ) : (
                "No name on the page"
              )}
            </p>
          </>
        )}
        {revoked && (
          <>
            <ResultHeading key="revoked">Link revoked</ResultHeading>
            <p className="text-muted">The old address no longer works.</p>
          </>
        )}
      </div>
      {address && (
        <div className="space-y-4">
          <Input
            ref={linkField}
            aria-label="Passport link"
            autoComplete="off"
            readOnly
            value={address}
            onFocus={(event) => event.target.select()}
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void copy()}>
              Copy link
            </Button>
            <a
              href={address}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles({ variant: "secondary" })}
            >
              Open page
            </a>
            <Button variant="quiet" aria-disabled={busy} onClick={revoke}>
              Revoke link
            </Button>
          </div>
          <p role="status" className="text-sm text-muted empty:sr-only">
            {copied === true && "Link copied"}
            {copied === false &&
              "Couldn’t copy the link. It is selected, so you can copy it yourself."}
          </p>
        </div>
      )}
    </section>
  );
}
