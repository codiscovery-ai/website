import { startTransition, Suspense, useState, useEffect, useRef } from "react";
import { X, ArrowRight } from "lucide-react";
import { Backdrop } from "./Backdrop";
import { projects } from "./catalog";
export function Poster() {
  return (
    <article className="poster">
      <h1>The Iris</h1>
      <em>Audited Discovery</em>
      <p>
        Not everything that shines is true. Move a lamp over 150 glass spheres,
        gather the brightest, and see in daylight how many were luck.
      </p>
      <img
        src="/instrument.webp"
        alt="A maple iris, half open, with an orange tab on its ring"
      />
      <p>
        <a href="/audited-discovery/#research">Read the research</a>
      </p>
    </article>
  );
}
// One boundary around every page, so a page stays until the next has loaded.
export function Shell({ path }: { path: string }) {
  return (
    <Suspense fallback={<main className="iris" />}>
      <Page path={path} />
    </Suspense>
  );
}
function Page({ path }: { path: string }) {
  const [route, setRoute] = useState(path),
    [zoom, setZoom] = useState(""),
    [orbit, orbitMode] = useState(false);
  function changeView(value: boolean) {
    orbitMode(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("view", "model");
    else url.searchParams.delete("view");
    history.replaceState(history.state, "", url);
  }
  useEffect(() => {
    if (
      path === "/" &&
      new URLSearchParams(location.search).get("view") === "model"
    )
      orbitMode(true);
  }, [path]);
  useEffect(() => {
    if (!orbit) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") changeView(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [orbit]);
  const active = projects.find(
    ({ play, href }) => play && route.startsWith(href),
  );
  const Instrument = active?.play;
  const entry = useRef<HTMLAnchorElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function back() {
      setZoom("");
      setRoute(location.pathname);
      if (location.pathname === "/")
        requestAnimationFrame(() =>
          entry.current?.focus({ preventScroll: true }),
        );
    }
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    document.title = active
      ? active.name + " · CoDiscovery"
      : "CoDiscovery.ai | Open-Ended Scientific Discovery with LLM Agents";
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href = active
      ? "/iris.png"
      : "/home.svg";
  }, [active]);
  function enter(href: string) {
    if (zoom) return;
    changeView(false);
    setZoom(href);
    import("./Iris");
  }
  function arrive() {
    history.pushState({ fromRoom: true }, "", zoom);
    startTransition(() => {
      setRoute(zoom);
      setZoom("");
    });
  }
  function leave() {
    if (top !== self) {
      top!.location.href = "/";
      return;
    }
    if (history.state?.fromRoom) {
      history.back();
      return;
    }
    history.pushState({}, "", "/");
    setRoute("/");
    requestAnimationFrame(() => entry.current?.focus());
  }
  if (Instrument) return <Instrument leave={leave} />;
  return (
    <main className={"room" + (zoom ? " zoom" : "") + (orbit ? " orbit" : "")}>
      <header className="mast">
        <strong>
          CoDiscovery<span>.ai</span>
        </strong>
        {orbit && (
          <button
            aria-label="Return to the page"
            onClick={() => changeView(false)}
          >
            <X />
          </button>
        )}
      </header>
      <h1>
        Research on <span>open-ended</span> scientific discovery with LLM agents
      </h1>
      <Backdrop
        stage={stage}
        orbit={orbit}
        zoom={!!zoom}
        arrive={arrive}
        fail={() => changeView(false)}
      />
      <div ref={stage} className="stage" />
      <section className="projects" aria-label="Projects">
        {projects.map(({ title, about, venue, href, image, name, play }) => (
          <article key={title}>
            <img src={image ?? "/covered.webp"} alt="" loading="lazy" />
            <em>{name}</em>
            <h2>{title}</h2>
            <p>{about}</p>
            <small>{venue}</small>
            <nav>
              <a
                className="next"
                ref={play && entry}
                href={href}
                aria-label={"View project: " + title}
                onClick={(e) => {
                  if (!play || e.ctrlKey || e.metaKey || e.shiftKey) return;
                  e.preventDefault();
                  enter(href);
                }}
              >
                View project <ArrowRight />
              </a>
            </nav>
          </article>
        ))}
      </section>
      {orbit && (
        <div className="orbit-help">
          Drag to rotate · Scroll or pinch to zoom
        </div>
      )}
    </main>
  );
}
