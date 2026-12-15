import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { AlertDialog } from "panelui-web/alert-dialog";
import { Avatar } from "panelui-web/avatar";
import { Button, buttonVariants } from "panelui-web/button";
import { Menu } from "panelui-web/menu";
import { NavigationMenu } from "panelui-web/navigation-menu";
import IconCalendarFilled from "@tabler/icons-react/icons/IconCalendarFilled";
import IconCaretDownFilled from "@tabler/icons-react/icons/IconCaretDownFilled";
import IconCompassFilled from "@tabler/icons-react/icons/IconCompassFilled";
import IconLayoutDashboardFilled from "@tabler/icons-react/icons/IconLayoutDashboardFilled";
import IconLockFilled from "@tabler/icons-react/icons/IconLockFilled";
import IconMoonFilled from "@tabler/icons-react/icons/IconMoonFilled";
import IconSunFilled from "@tabler/icons-react/icons/IconSunFilled";
import IconPlusFilled from "@tabler/icons-react/icons/IconPlusFilled";
import IconTicketFilled from "@tabler/icons-react/icons/IconTicketFilled";
import IconUserFilled from "@tabler/icons-react/icons/IconUserFilled";

/** Set by the event editor so that signing out from the nav bar never drops edits silently. */
export const unsaved = { current: false };

export async function signOut() {
  const { createAuthClient } = await import("better-auth/client");
  const res = await createAuthClient({ baseURL: location.origin }).signOut();
  if (res.error) throw new Error();
  unsaved.current = false;
  location.replace("/organizer");
}

export function Header() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-2 sm:px-4">
        <NavigationMenu variant="bar" aria-label="Main" barClassName="bg-transparent ring-0">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2 pr-2 text-xl font-medium tracking-tight max-[360px]:pr-0 sm:pr-5"
          >
            <IconTicketFilled aria-hidden size={30} className="-rotate-12 text-primary" />
            <span className="max-sm:sr-only">Evently</span>
          </Link>
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Link
                active={path === "/" || path.startsWith("/events/")}
                render={<Link to="/" />}
                className="h-11 data-active:bg-accent data-active:text-primary max-[360px]:px-2"
              >
                <span className="flex items-center gap-2">
                  <IconCompassFilled aria-hidden className="size-4 max-sm:hidden" />
                  Explore
                </span>
              </NavigationMenu.Link>
            </NavigationMenu.Item>
            <NavigationMenu.Item>
              <NavigationMenu.Link
                active={path === "/organizer"}
                render={<Link to="/organizer" search={{}} />}
                className="h-11 data-active:bg-accent data-active:text-primary max-[360px]:px-2"
              >
                <span className="flex items-center gap-2">
                  <IconLayoutDashboardFilled aria-hidden className="size-4 max-sm:hidden" />
                  Organizer
                </span>
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Actions className="ml-auto gap-0 sm:gap-1">
            <ThemeToggle />
            <Account />
          </NavigationMenu.Actions>
        </NavigationMenu>
      </div>
    </header>
  );
}

function ThemeToggle() {
  // Unknown until mounted: the saved choice lives in the browser, not on the server.
  const [dark, setDark] = useState<boolean>();
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  if (dark === undefined) return <span className="block size-11" />;
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem("theme", next ? "dark" : "light");
        } catch {
          // Private mode: the choice lasts for this visit only.
        }
        setDark(next);
      }}
    >
      {dark ? <IconSunFilled aria-hidden /> : <IconMoonFilled aria-hidden />}
    </Button>
  );
}

function Account() {
  const [email, setEmail] = useState<string | null>();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch("/api/auth/get-session")
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
        .then((data: { user?: { email?: string } } | null) => {
          if (live) setEmail(data?.user?.email ?? null);
        });
    void load();
    window.addEventListener("evently:session", load);
    return () => {
      live = false;
      window.removeEventListener("evently:session", load);
    };
  }, []);
  const leave = () => signOut().catch(() => setFailed(true));
  // Nothing until the session is known, so the bar never flashes the wrong control.
  if (email === undefined) return <span className="block h-10 w-10" />;
  if (email === null)
    return (
      <Link to="/organizer" search={{}} className={buttonVariants({ variant: "outline" })}>
        <IconUserFilled aria-hidden />
        Sign in
      </Link>
    );
  return (
    <>
      <Menu>
        <Menu.Trigger
          render={
            <Button variant="ghost" className="h-11 gap-2 px-1.5 sm:pr-3" aria-label="Account" />
          }
        >
          <Avatar name={email} size="sm" fallback={<IconUserFilled aria-hidden size={16} />} />
          <span className="max-w-48 truncate text-sm font-medium max-md:hidden">{email}</span>
          <IconCaretDownFilled
            aria-hidden
            className="size-3.5 text-muted-foreground max-sm:hidden"
          />
        </Menu.Trigger>
        <Menu.Content align="end" className="min-w-56">
          <Menu.Group>
            <Menu.GroupLabel className="max-w-64 truncate">
              {failed ? "Sign-out failed. Try again." : email}
            </Menu.GroupLabel>
            <Menu.Item render={<Link to="/organizer" search={{}} />}>
              <IconCalendarFilled aria-hidden />
              My events
            </Menu.Item>
            <Menu.Item render={<Link to="/organizer" search={{ view: "new" }} />}>
              <IconPlusFilled aria-hidden />
              Create event
            </Menu.Item>
          </Menu.Group>
          <Menu.Separator />
          <Menu.Item onClick={() => (unsaved.current ? setConfirming(true) : void leave())}>
            <IconLockFilled aria-hidden />
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialog.Content tone="destructive" size="sm">
          <AlertDialog.Title>Sign out without saving?</AlertDialog.Title>
          <AlertDialog.Description>Your unsaved changes will be lost.</AlertDialog.Description>
          <AlertDialog.Footer>
            <AlertDialog.Cancel>Keep editing</AlertDialog.Cancel>
            <AlertDialog.Action onClick={leave}>Sign out</AlertDialog.Action>
          </AlertDialog.Footer>
        </AlertDialog.Content>
      </AlertDialog>
    </>
  );
}
