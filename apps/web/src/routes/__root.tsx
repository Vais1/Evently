import { createRootRoute, HeadContent, Scripts, Outlet, Link } from "@tanstack/react-router";
import { buttonVariants } from "panelui-web/button";
import { Header } from "../shell";
import "@fontsource-variable/dm-sans";
import "../style.css";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Evently" },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
  }),
  notFoundComponent: () => (
    <section className="grid justify-items-center gap-4 py-20 text-center">
      <h1>Page not found</h1>
      <Link to="/" className={buttonVariants({ variant: "outline", size: "lg" })}>
        Browse events
      </Link>
    </section>
  ),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets the saved or system theme before first paint, so a dark screen never flashes light. */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed literal, no user input
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}',
          }}
        />
        <HeadContent />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-3">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
          <Outlet />
        </main>
        <Scripts />
      </body>
    </html>
  ),
});
