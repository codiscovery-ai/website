import { Suspense, useState, useEffect, useRef, type ReactNode } from "react";
import {
  List,
  Info,
  X,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Box,
} from "lucide-react";
import { Backdrop } from "./Backdrop";
import { bays, paper } from "./catalog";
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function Poster() {
  return (
    <article className="poster">
      <h1>The Filter</h1>
      <em>Audited Discovery</em>
      <p>{bays[0].question}</p>
      <div className="poster-art">
        <Backdrop detail />
      </div>
      <p>
        Compare 300 claims on exploratory and independent samples. Test each
        separately or apply the Benjamini–Yekutieli rule to the collection.
      </p>
      <a href={paper}>
        Controlling False Discoveries via Auditing Scientific Agents · Table 16
      </a>
    </article>
  );
}
export function Shell({ path }: { path: string }) {
  const [route, setRoute] = useState(path),
    [sheet, open] = useState(""),
    [bay, show] = useState(0),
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
    if (!orbit || sheet) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") changeView(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [orbit, sheet]);
  const active = bays.find((b) => b.slug && route.split("/")[2] === b.slug);
  const Instrument = active?.Instrument;
  const entry = useRef<HTMLAnchorElement>(null);
  const timer = useRef(0);
  useEffect(() => {
    function back() {
      clearTimeout(timer.current);
      setZoom(false);
      open("");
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
    document.title = (active?.name ?? "The Observatory") + " · CoDiscovery";
  }, [active]);
  function enter(slug: string) {
    if (zoom) return;
    open("");
    changeView(false);
    setZoom(true);
    timer.current = window.setTimeout(
      () => {
        const path = "/observatory/" + slug + "/";
        history.pushState(
          { fromRoom: true },
          "",
          path + (sessionStorage.getItem(slug) ?? ""),
        );
        setRoute(path);
        setZoom(false);
        window.scrollTo(0, 0);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650,
    );
  }
  function leave() {
    if (history.state?.fromRoom) {
      history.back();
      return;
    }
    history.pushState({}, "", "/observatory/");
    setRoute("/observatory/");
    requestAnimationFrame(() => entry.current?.focus());
  }
  if (Instrument)
    return (
      <Suspense fallback={<Poster />}>
        <Instrument leave={leave} />
      </Suspense>
    );
  return (
    <main className={"room" + (zoom ? " zoom" : "") + (orbit ? " orbit" : "")}>
      <header className="mast">
        <strong>CoDiscovery</strong>
        <nav>
          <button
            className="orbit-toggle"
            aria-label={orbit ? "Return to collection" : "Rotate 3D model"}
            title={orbit ? "Return to collection" : "Rotate 3D model"}
            onClick={() => changeView(!orbit)}
          >
            {orbit ? <X /> : <Box />}
          </button>
          <button
            onClick={() => open("Index")}
            aria-label="Index"
            title="Index"
          >
            <List />
          </button>
        </nav>
      </header>
      <h1>The Observatory</h1>
      <div
        className="stage"
        style={{ "--center": bays[bay].position + "%" } as React.CSSProperties}
      >
        <Backdrop orbit={orbit} zoom={zoom} fail={() => changeView(false)} />
        {bays.map((b, i) => {
          const label = <span className="tag">{b.name}</span>;
          const style = { left: b.position + "%" };
          return b.href ? (
            <a
              key={i}
              className={
                "bay " +
                (bay === i ? "current " : "") +
                (b.slug ? "live" : "paper")
              }
              title={b.slug ? b.title : b.title + " paper"}
              ref={b.slug ? entry : null}
              href={b.slug ? "/observatory/" + b.slug + "/" : b.href}
              style={style}
              aria-label={b.slug ? "Open " + b.name : b.title + " paper"}
              onFocus={() => show(i)}
              onClick={(e) => {
                if (b.slug && !e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  enter(b.slug);
                }
              }}
            >
              {label}
            </a>
          ) : (
            <div
              key={i}
              title="In development"
              className={"bay future " + (bay === i ? "current" : "")}
              style={style}
            >
              {label}
            </div>
          );
        })}
      </div>
      {orbit && (
        <div className="orbit-help">
          Drag to rotate · Scroll or pinch to zoom
        </div>
      )}
      <nav className="mobile">
        <button onClick={() => show((bay + 2) % 3)}>
          <ChevronLeft /> Previous
        </button>
        <span>{bay + 1} / 3</span>
        <button onClick={() => show((bay + 1) % 3)}>
          Next <ChevronRight />
        </button>
      </nav>
      {sheet && (
        <Sheet title={sheet} close={() => open("")}>
          {sheet === "Index" ? (
            <>
              <button className="line" onClick={() => open("About")}>
                <Info /> About the Observatory
              </button>
              <h3>Instruments</h3>
              {bays
                .filter((b) => b.slug)
                .map((b) => (
                  <button
                    key={b.slug}
                    className="line"
                    onClick={() => enter(b.slug!)}
                  >
                    {b.name} · {b.title}
                    <Play />
                  </button>
                ))}
              <h3>Research papers</h3>
              {bays
                .filter((b) => b.href)
                .map((b) => (
                  <a className="line" key={b.name} href={b.href}>
                    {b.title}
                    <ArrowUpRight />
                  </a>
                ))}
              <a className="line" href="/AgentSSL/">
                AgentSSL
                <ArrowUpRight />
              </a>
            </>
          ) : (
            <>
              <h3>The Observatory</h3>
              <p>
                A collection of interactive instruments for exploring how AI
                agents make scientific discoveries.
              </p>
              <p>
                Start with The Filter. Each glass sphere holds a claim. Change
                the light to see whether the evidence holds up in a new sample.
              </p>
              <p>
                The Prism links to our Contrastive Discovery paper. The Atlas is
                still in development.
              </p>
              <button className="primary" onClick={() => enter("filter")}>
                Open The Filter
              </button>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
