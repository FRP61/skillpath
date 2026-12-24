import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "@/api/client";
import { Button, buttonStyles } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { ErrorMessage, Loading, NotFound } from "@/components/ui/message";
import { Passport } from "@/features/passport/Passport";
import { whenAwake } from "@/features/system/whenAwake";
import { usePageTitle } from "@/lib/usePageTitle";

/** The public page behind a passport link. It never starts a session. */
export function PassportPage() {
  const { token = "" } = useParams();
  usePageTitle("Skill passport");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["passport", token],
    retry: false,
    networkMode: "always",
    gcTime: 0, // a revoked passport must not come back from the cache
    queryFn: async ({ signal }) => {
      const { data, response } = await whenAwake(
        (signal) =>
          api.GET("/passports/{token}", {
            params: { path: { token } },
            credentials: "omit",
            referrerPolicy: "no-referrer",
            cache: "no-store",
            signal,
          }),
        signal,
      );
      // 422: longer than any real token.
      if ([404, 422].includes(response.status)) return null;
      if (!data) throw response;
      return data;
    },
  });
  return (
    <main className="mx-auto w-full max-w-4xl grow px-6 pt-8 pb-12">
      {/* React moves it to <head> and removes it with the page. */}
      <meta name="robots" content="noindex" />
      {/* Plain links, not <Link>: this page is served with `no-referrer` (vercel.json),
          and the YouTube player refuses to start in such a document. */}
      <a
        href="/"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center rounded-sm"
      >
        <Logo />
      </a>
      <div className="mt-10">
        {!isError && data ? (
          <Passport passport={data} />
        ) : !isError && data === null ? (
          <NotFound title="Passport not found">
            Check the link. Its owner may have revoked it.
          </NotFound>
        ) : isPending ? (
          <Loading>Loading the passport…</Loading>
        ) : (
          <>
            <ErrorMessage>
              Couldn’t load the passport. Check your connection and try again.
            </ErrorMessage>
            <Button className="mt-6" onClick={() => void refetch()}>
              Try again
            </Button>
          </>
        )}
      </div>
      {!isError && data !== undefined && (
        <a
          href="/start"
          rel="noreferrer"
          className={buttonStyles({ variant: "secondary", className: "mt-10" })}
        >
          Set your own goal
        </a>
      )}
    </main>
  );
}
