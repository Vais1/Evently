import { createRootRoute, HeadContent, Scripts, Outlet, Link } from "@tanstack/react-router";
import IconTicket from "@tabler/icons-react/icons/IconTicket";
import IconLayoutDashboard from "@tabler/icons-react/icons/IconLayoutDashboard";
import IconCompass from "@tabler/icons-react/icons/IconCompass";
import "@evently/ui";
import "@fontsource-variable/dm-sans";
import "../style.css";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Evently" },
    ],
  }),
  notFoundComponent: () => (
    <section className="empty">
      <h1>Page not found</h1>
      <Link to="/">Browse events</Link>
    </section>
  ),
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <header>
          <nav aria-label="Main">
            <Link className="brand" to="/">
              <IconTicket aria-hidden size={31} stroke={2.2} />
              Evently
            </Link>
            <Link to="/" activeOptions={{ exact: true }}>
              <IconCompass aria-hidden />
              Explore
            </Link>
            <Link to="/organizer" search={{}} activeOptions={{ includeSearch: false }}>
              <IconLayoutDashboard aria-hidden />
              Organizer
            </Link>
          </nav>
        </header>
        <main id="main">
          <Outlet />
        </main>
        <Scripts />
      </body>
    </html>
  ),
});
