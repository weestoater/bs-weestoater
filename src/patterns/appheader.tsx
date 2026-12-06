import { useEffect, useRef, useState } from "react";
import { Collapse, Navbar, NavbarBrand, Nav, NavItem, Button } from "reactstrap";
import { NavLink, useLocation } from "react-router-dom";
import { HashLink } from "react-router-hash-link";
import type { NavigationItem } from "../types/weecms";
import { getSupabaseClient, createNavigationService } from "../../backend/index.js";
import { getCategoryPages } from "../utils/categoryPages";
import wsIcon from "../assets/img/weestoater-icon.png";
import { SettingsModal } from "../components/global/SettingsModal";
import { NAVIGATION_CHANGED_EVENT } from "../utils/navigationEvents";

const HashLinkSafe = HashLink as unknown as React.ComponentType<Record<string, unknown>>;

export const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [items, setItems] = useState<NavigationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const hoverOpened = useRef<string | null>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    let cancelled = false;
    let requestId = 0;
    async function loadNavigation() {
      const currentRequest = ++requestId;
      try {
        const navService = createNavigationService(getSupabaseClient());
        const navigation = await navService.getNavigationItems({ includeHidden: false });
        const categories = navigation.some((item) => item.category_page_id || item.path.startsWith("/topics/"))
          ? await getCategoryPages()
          : [];
        const publishedIds = new Set(categories.map((category) => category.id));
        const publishedPaths = new Set(categories.filter((category) => !category.is_builtin).map((category) => `/topics/${category.slug}`));
        if (!cancelled && currentRequest === requestId) {
          setItems(navigation.filter((item) =>
            (!item.category_page_id || publishedIds.has(item.category_page_id))
            && (!item.path.startsWith("/topics/") || publishedPaths.has(item.path)),
          ));
          setError(null);
        }
      } catch (err) {
        console.error("Failed to load navigation:", err);
        if (!cancelled && currentRequest === requestId) {
          setItems([]);
          setError("Navigation could not be loaded. Please try again later.");
        }
      }
    }
    loadNavigation();
    window.addEventListener(NAVIGATION_CHANGED_EVENT, loadNavigation);
    return () => {
      cancelled = true;
      window.removeEventListener(NAVIGATION_CHANGED_EVENT, loadNavigation);
    };
  }, [pathname]);

  useEffect(() => {
    if (!openGroup) return;
    const closeOutside = (event: PointerEvent) => {
      const nav = document.getElementById("main-navigation")?.closest("nav");
      if (event.target instanceof Node && !nav?.contains(event.target)) setOpenGroup(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const group = document.getElementById(`nav-group-${openGroup}`)?.parentElement;
      if (group?.contains(document.activeElement)) {
        event.preventDefault();
        group.querySelector("button")?.focus();
      }
      hoverOpened.current = null;
      setOpenGroup(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openGroup]);

  const closeMenu = () => {
    setIsOpen(false);
    setOpenGroup(null);
  };

  const renderLink = (item: NavigationItem, child = false) => {
    const className = child ? "nav-link dropdown-item" : "nav-link";
    if (item.external) {
      try {
        const url = new URL(item.path);
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported protocol");
      } catch {
        console.error(`Invalid external navigation URL for ${item.label}`);
        return null;
      }
      return (
        <a href={item.path} className={className} onClick={closeMenu}
          target={item.new_window ? "_blank" : undefined}
          rel={item.new_window ? "noopener noreferrer" : undefined}>
          {item.icon && <i className={`${item.icon} me-1`} aria-hidden="true" />}{item.label}
        </a>
      );
    }
    if (!item.path.startsWith("/") || item.path.startsWith("//")) {
      console.error(`Invalid internal navigation path for ${item.label}`);
      return null;
    }
    return (
      <NavLink to={item.path} end className={({ isActive }) => `${className}${isActive ? " active" : ""}`} onClick={closeMenu}>
        {item.icon && <i className={`${item.icon} me-1`} aria-hidden="true" />}{item.label}
      </NavLink>
    );
  };

  const handleThemeChange = (newTheme: "light" | "dark" | "high-contrast" | "gov-uk") => {
    if (newTheme === "high-contrast") {
      document.documentElement.setAttribute("data-theme", "dark");
      document.documentElement.setAttribute("data-high-contrast", "true");
    } else {
      document.documentElement.setAttribute("data-theme", newTheme);
      document.documentElement.removeAttribute("data-high-contrast");
    }
    localStorage.setItem("weestoater:theme", newTheme);
  };

  const roots = items.filter((item) => !item.parent_id);
  return (
    <>
      <Navbar color="light" light expand="lg" aria-label="Main navigation">
        <HashLinkSafe to="#content" className="skip-link">Skip to main content</HashLinkSafe>
        <NavbarBrand>
          <img src={wsIcon} alt="weestoater logo" className="header-app-logo" />
          <span>weestoater</span>
        </NavbarBrand>
        <button className="navbar-toggler" type="button" aria-label="Toggle navigation"
          aria-expanded={isOpen} aria-controls="main-navigation"
          onClick={() => { setIsOpen((open) => !open); setOpenGroup(null); }}>
          <span className="navbar-toggler-icon" aria-hidden="true" />
        </button>
        <Collapse id="main-navigation" isOpen={isOpen} navbar>
          <Nav className="me-auto" navbar>
            {roots.map((item) => {
              const children = items.filter((child) => child.parent_id === item.id);
              if (!item.is_group && children.length === 0) return <NavItem key={item.id}>{renderLink(item)}</NavItem>;
              if (children.length === 0) return null;
              const expanded = openGroup === item.id;
              return (
                <NavItem key={item.id} className="dropdown site-nav-group"
                  onMouseEnter={() => {
                    if (window.matchMedia("(min-width: 62rem) and (hover: hover)").matches) {
                      hoverOpened.current = item.id;
                      setOpenGroup(item.id);
                    }
                  }}
                  onMouseLeave={(event) => {
                    hoverOpened.current = null;
                    if (!event.currentTarget.contains(document.activeElement)) setOpenGroup(null);
                  }}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(":hover")) setOpenGroup(null);
                  }}>
                  <button type="button" className="nav-link dropdown-toggle"
                    aria-expanded={expanded} aria-controls={`nav-group-${item.id}`}
                    onClick={() => {
                      if (hoverOpened.current === item.id) {
                        hoverOpened.current = null;
                        setOpenGroup(item.id);
                      } else {
                        setOpenGroup((current) => current === item.id ? null : item.id);
                      }
                    }}>
                    {item.label}
                  </button>
                  <ul id={`nav-group-${item.id}`} className={`dropdown-menu${expanded ? " show" : ""}`} hidden={!expanded}>
                    {!item.is_group && <li>{renderLink(item, true)}</li>}
                    {children.map((child) => <li key={child.id}>{renderLink(child, true)}</li>)}
                  </ul>
                </NavItem>
              );
            })}
          </Nav>
          <div className="ms-auto d-flex align-items-center gap-2">
            <Button color="link" className="settings-button" onClick={() => setSettingsOpen((open) => !open)}
              aria-label="Open accessibility settings" title="Accessibility Settings">
              <i className="bi bi-universal-access-circle" aria-hidden="true" />
              <span className="settings-label">Settings</span>
            </Button>
          </div>
        </Collapse>
      </Navbar>
      {error && <p role="alert" className="alert alert-danger mb-0">{error}</p>}
      <SettingsModal isOpen={settingsOpen} toggle={() => setSettingsOpen((open) => !open)} onThemeChange={handleThemeChange} />
    </>
  );
};
