import { createRootRoute, HeadContent, Scripts, Outlet, Link } from "@tanstack/react-router";
import { buttonVariants } from "panelui-web/button";
import IconTicket from "@tabler/icons-react/icons/IconTicket";
import IconLayoutDashboard from "@tabler/icons-react/icons/IconLayoutDashboard";
import IconCompass from "@tabler/icons-react/icons/IconCompass";
import "@fontsource-variable/dm-sans";
import "../style.css";
const navLink = buttonVariants({
  variant: "ghost",
  size: "lg",
  className: "px-3 text-muted-foreground no-underline aria-[current=page]:text-primary sm:px-4",
});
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
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-3">
          Skip to content
        </a>
        <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur print:hidden">
          <nav
            aria-label="Main"
            className="mx-auto flex h-16 w-full max-w-6xl items-center gap-1 px-4 sm:px-6"
          >
            <Link
              to="/"
              className="mr-auto flex min-h-11 items-center gap-2 text-xl font-bold tracking-tight"
            >
              <IconTicket aria-hidden size={28} stroke={2.2} className="-rotate-12 text-primary" />
              Evently
            </Link>
            <Link to="/" activeOptions={{ exact: true }} className={navLink}>
              <IconCompass aria-hidden className="max-sm:hidden" />
              Explore
            </Link>
            <Link
              to="/organizer"
              search={{}}
              activeOptions={{ includeSearch: false }}
              className={navLink}
            >
              <IconLayoutDashboard aria-hidden className="max-sm:hidden" />
              Organizer
            </Link>
          </nav>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
          <Outlet />
        </main>
        <Scripts />
      </body>
    </html>
  ),
});
