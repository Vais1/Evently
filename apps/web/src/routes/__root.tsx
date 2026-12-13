import { createRootRoute, HeadContent, Scripts, Outlet, Link } from "@tanstack/react-router";
import IconTicket from "@tabler/icons-react/icons/IconTicket";
import "@evently/ui";
import "../style.css";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Evently" },
    ],
  }),
  notFoundComponent: () => <h1>Page not found</h1>,
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <Link to="/">
            <IconTicket aria-hidden size={32} />
            Evently
          </Link>
        </header>
        <main>
          <Outlet />
        </main>
        <Scripts />
      </body>
    </html>
  ),
});
