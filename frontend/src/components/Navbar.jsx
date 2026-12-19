import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import { MoonIcon, SearchIcon, SunIcon } from "./ui/Icons";

export function navigate(path) {
  if (window.location.pathname + window.location.search === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new Event("popstate"));
}

export default function Navbar() {
  const currentPath = window.location.pathname;
  const [searchQuery, setSearchQuery] = useState("");
  const [pipelineState, setPipelineState] = useState(null);
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains("dark");
  });

  const toggleTheme = () => {
    if (document.documentElement.classList.contains("dark")) {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("osint_theme", "light");
      setIsDark(false);
    } else {
      document.documentElement.classList.add("dark");
      localStorage.setItem("osint_theme", "dark");
      setIsDark(true);
    }
  };

  useEffect(() => {
    let mounted = true;
    const checkStatus = async () => {
      try {
        const data = await apiClient.fetchPipelineStatus();
        if (mounted) setPipelineState(data);
      } catch (_) {}
    };
    checkStatus();
    const interval = setInterval(checkStatus, 5000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const navItems = [
    { label: "Overview", path: "/", exact: true },
    { label: "Events", path: "/events" },
    { label: "Sources", path: "/sources" },
    { label: "Assistant", path: "/assistant" },
    { label: "Pipeline", path: "/pipeline" },
  ];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const isRunning = Boolean(pipelineState?.running);
  const isActivePath = (item) =>
    item.exact
      ? currentPath === "/"
      : currentPath === item.path || currentPath.startsWith(`${item.path}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-14 items-center gap-4 py-2">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex shrink-0 items-baseline whitespace-nowrap rounded text-left"
            aria-label="OSINT-EIP home"
          >
            <span className="font-serif text-lg font-normal leading-none tracking-tight text-ink">
              OSINT-EIP
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden h-10 items-stretch gap-3 lg:flex xl:gap-5"
          >
            {navItems.map((item) => {
              const isActive = isActivePath(item);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center whitespace-nowrap border-b-2 px-0.5 text-[0.8125rem] font-normal transition-colors ${
                    isActive
                      ? "border-accent text-ink"
                      : "border-transparent text-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <form
            onSubmit={handleSearchSubmit}
            className="ml-auto hidden min-w-0 flex-1 md:block md:max-w-[200px] xl:max-w-xs"
            role="search"
          >
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <SearchIcon size={14} />
              </span>
              <input
                type="search"
                aria-label="Search intelligence events"
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="field-input min-h-8 rounded-full pl-9 text-[0.8125rem]"
              />
            </div>
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <button
              type="button"
              onClick={() => navigate("/pipeline")}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-1 text-xs text-muted transition-colors hover:text-ink sm:inline-flex"
              title="Pipeline operational status"
            >
              <span
                className={
                  isRunning ? "text-warning-ink" : "text-accent-strong"
                }
              >
                {isRunning
                  ? pipelineState?.current_phase || "Ingesting"
                  : "Ready"}
              </span>
              <span className="hidden xl:inline">Pipeline</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-transparent px-3 text-xs font-normal text-ink transition-colors hover:border-ink hover:bg-subtle"
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle color theme"
            >
              {isDark ? (
                <>
                  <SunIcon size={13} className="text-warning" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <MoonIcon size={13} />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary mobile"
          className="flex items-center gap-4 overflow-x-auto border-t border-line lg:hidden"
        >
          {navItems.map((item) => {
            const isActive = isActivePath(item);

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-8 items-center whitespace-nowrap border-b-2 px-0.5 text-[0.8125rem] font-normal transition-colors ${
                  isActive
                    ? "border-accent text-ink"
                    : "border-transparent text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
