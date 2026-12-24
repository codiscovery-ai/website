import { startTransition, Suspense, useState, useEffect, useRef } from "react";
import { X, ArrowLeft, ArrowRight } from "lucide-react";
import { Backdrop, flight } from "./Backdrop";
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
        <a href="/audited-discovery/">Read the research</a>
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
    [zoom, setZoom] = useState(false),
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
      !path.split("/")[2] &&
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
  const active = projects.find((p) => p.play?.slug === route.split("/")[2]);
  const Instrument = active?.play?.Instrument;
  const entry = useRef<HTMLAnchorElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => {
    function back() {
      clearTimeout(timer.current);
      setZoom(false);
      setRoute(location.pathname);
      if (!location.pathname.split("/")[2])
        requestAnimationFrame(() =>
          entry.current?.focus({ preventScroll: true }),
        );
    }
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    document.title = active
      ? active.name + " · CoDiscovery"
      : "CoDiscovery.ai | Open-Ended Scientific Discovery with LLM Agents";
  }, [active]);
  function enter(slug: string) {
    if (zoom) return;
    changeView(false);
    setZoom(true);
    import("./Iris");
    timer.current = window.setTimeout(
      () => {
        const path = "/observatory/" + slug + "/";
        history.pushState({ fromRoom: true }, "", path);
        startTransition(() => {
          setRoute(path);
          setZoom(false);
        });
        window.scrollTo(0, 0);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : document.querySelector(".rendered")
          ? flight
          : 250,
    );
  }
  function leave() {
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
        zoom={zoom}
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
              {play && (
                <a
                  className="next"
                  ref={entry}
                  href={"/observatory/" + play.slug + "/"}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey) return;
                    e.preventDefault();
                    enter(play.slug);
                  }}
                >
                  Try {name} <ArrowRight />
                </a>
              )}
              <a
                className="quiet"
                href={href}
                aria-label={"Read the research: " + title}
              >
                Read the research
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
