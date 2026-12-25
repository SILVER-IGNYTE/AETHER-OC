import {
  history,
  identity,
  remember,
  getEntry,
  forget,
  wallpaper,
  type Entry,
} from "./cache";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as PE,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Crosshair,
  ChevronsLeft,
  Gauge,
  Swords,
  Gem,
  Hexagon,
  Settings2,
  Settings as Gear,
  Maximize,
  Minimize,
  BookOpen,
  Sparkles,
  UsersRound,
  Camera,
  X,
  Plus,
  ArrowUp,
  ArrowDown,
  SendHorizontal,
  Sun,
  Moon,
  CloudLightning,
  Star,
  Orbit,
  Sword,
  Feather,
  Zap,
  ChevronsRight,
  Shield,
  Wind,
  Heart,
  Flame,
  SunMedium,
  Trash2,
  ChevronDown,
  Check,
  ImagePlus,
  House,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import {
  clamp,
  compile,
  initial,
  parse,
  readImage,
  roster,
  starter,
  summon,
  type Settings,
  type OC,
  type Spell,
} from "./imagine";
import type { Game, Status } from "./game";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/nunito-sans/latin-600.css";
import "@fontsource/nunito-sans/latin-800.css";
import "./style.css";

type Modal =
  "settings" | "help" | "studio" | "roster" | "imagine" | "spells" | "";
function Crest() {
  return (
    <svg className="crest" viewBox="0 0 240 94" aria-hidden>
      <defs>
        <linearGradient id="gold" x2="0" y2="1">
          <stop stopColor="#956128" />
          <stop offset=".5" stopColor="#e3b45e" />
          <stop offset="1" stopColor="#956128" />
        </linearGradient>
        <g id="wing">
          <path
            fill="url(#gold)"
            d="M3 22 Q30 38 74 38 L96 55 Q85 47 50 42 Q19 38 3 22 M21 39 Q48 46 69 46 L82 54 Q44 52 21 39 M44 54 L78 56 89 62 Q62 61 44 54 M68 65L90 65 98 69Q81 70 68 65"
          />
          <path
            fill="#203d68"
            d="M47 20Q80 38 96 38L103 49Q69 37 47 20M77 30L91 29 98 36Z"
          />
          <path d="M71 72Q101 70 115 56L106 68Q92 75 71 72" fill="#264468" />
        </g>
      </defs>
      <use href="#wing" />
      <use href="#wing" transform="translate(240 0) scale(-1 1)" />
      <circle
        cx="120"
        cy="47"
        r="29"
        fill="none"
        stroke="url(#gold)"
        strokeWidth="1.6"
      />
      <path
        d="M120 11L155 47L120 83L85 47Z"
        fill="none"
        stroke="#b8883d"
        strokeWidth="1.5"
      />
      <path
        d="M120 0L130 36L164 47L130 57L120 94L110 57L76 47L110 36Z"
        fill="#1b3863"
      />
      <path
        fill="url(#gold)"
        d="M120 10L120 47H85L111 39Z M120 84V47H155L129 55Z"
      />
      <path fill="#fcf6d7" d="M120 22L132 47L120 72L108 47Z" />
      <path fill="#1a4f85" d="M120 28L128 47L120 66L112 47Z" />
      <path fill="#67e8fd" d="M120 34V59L115 47Z" />
      <path fill="#2aabe1" d="M120 34V59L125 47Z" />
    </svg>
  );
}
function Round({
  label,
  children,
  onClick,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={"round " + className}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function SpellIcon({ s }: { s: Spell }) {
  if (s.icon) return <span className="sigil">{s.icon}</span>;
  const Icon = [
    Zap,
    Swords,
    Shield,
    Orbit,
    Gem,
    /heal|mend|bloom|cure/i.test(s.name) ? Heart : Hexagon,
  ][s.kind];
  return <Icon />;
}
function Slots({
  imgs,
  set,
  error,
}: {
  imgs: string[];
  set: (v: string[]) => void;
  error: (s: string) => void;
}) {
  return (
    <div className="slots">
      {["Front", "Side", "Back", "Action / Detail"].map((l, i) => (
        <div key={l}>
          <label>
            {imgs[i] ? <img src={imgs[i]} alt={l} /> : <ImagePlus />}
            <span>{l}</span>
            <input
              type="file"
              aria-label={l}
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = "";
                try {
                  const v = await readImage(f);
                  const next = imgs.slice();
                  next[i] = v;
                  set(next);
                } catch {
                  error("This image could not be decoded. Try a PNG or JPEG.");
                }
              }}
            />
          </label>
          {imgs[i] && (
            <Round
              label={"Remove " + l}
              onClick={() => {
                const v = imgs.slice();
                v[i] = "";
                set(v);
              }}
            >
              <X size={15} />
            </Round>
          )}
        </div>
      ))}
    </div>
  );
}
const empty = ["", "", "", ""];
const names = {
  settings: "Settings",
  help: "Field Guide",
  roster: "OC Roster",
  studio: "AI OC Summon",
  imagine: "Imagine",
  spells: "Signature Spells",
};
const examples = [
  "Switch to aerial dogfight controls",
  "Give me a hoverboard and time-slow",
  "Make everything zero-gravity",
  "Mech controls with orbital barrage",
  "Spawn a rideable hover-bike",
  "Build a floating shrine island",
  "Create a crystal forest",
  "Summon a giant crimson dragon",
  "Go to north gate",
  "Go to plains",
  "Go to city",
  "Sakura forest, sunset, 0.35x gravity",
  "Crimson eclipse, spawn a dragon boss",
  "Give me flight, blink and a fire aura",
];
function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<Game | null>(null);
  const [art, setArt] = useState(""),
    [archive, setArchive] = useState<Entry[]>([]);
  const [modal, open] = useState<Modal>(""),
    [play, setPlay] = useState(false),
    [photo, setPhoto] = useState(false),
    [busy, wait] = useState(false),
    [loading, load] = useState(false);
  const [err, error] = useState(""),
    [message, setMessage] = useState(""),
    [settings, save] = useState(initial),
    [draft, edit] = useState(initial);
  const [oc, select] = useState(starter),
    [saved, list] = useState<OC[]>([]),
    [info, report] = useState<Status>(),
    [full, setFull] = useState(false),
    [fps, stats] = useState(false);
  const [prompt, write] = useState(""),
    [desc, describe] = useState(""),
    [imgs, upload] = useState(empty),
    [refs, setRefs] = useState(empty);
  const [joy, move] = useState([0, 0]),
    [zoom, magnify] = useState(1);
  const timer = useRef(0),
    request = useRef<AbortController | null>(null);
  const notify = (s: string) => {
    setMessage(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 2500);
  };
  const show = (m: Modal) => {
    error("");
    if (m === "settings") edit(settings);
    open(m);
    game.current?.clear();
  };
  const close = () => {
    request.current?.abort();
    show("");
  };
  const cinematic = (v: boolean) => {
    setPhoto(v);
    const g = game.current!;
    g.clear();
    g.photo = v;
    if (!v) g.zoom = 1;
    magnify(g.zoom);
  };
  useEffect(() => {
    wallpaper()
      .then((v) => setArt(v || ""))
      .catch(() => {});
    history()
      .then(setArchive)
      .catch(() => {});
    roster()
      .then(list)
      .catch(() => notify("Local roster storage unavailable"));
    const screen = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", screen);
    return () => {
      document.removeEventListener("fullscreenchange", screen);
      game.current?.dispose();
    };
  }, []);
  useEffect(() => {
    const g = game.current;
    if (g) g.paused = !!modal;
    const keyboard = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (modal) close();
        else if (photo) cinematic(false);
        else show("settings");
      }
      if (!modal && play && !photo && e.key.toLowerCase() === "i")
        show("imagine");
      if (!modal && play && e.key.toLowerCase() === "p") cinematic(!photo);
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [modal, play, photo]);
  async function enter(o = oc) {
    if (loading) return;
    load(true);
    close();
    try {
      const { Game } = await import("./game");
      if (game.current) game.current.equip(o);
      else game.current = new Game(canvas.current!, notify, report, select, o);
      select(o);
      setPlay(true);
    } catch (e) {
      console.error(e);
      notify("Unable to start 3D. Enable WebGL 2 and reload.");
    } finally {
      load(false);
    }
  }
  const exit = () => {
    close();
    game.current?.dispose();
    game.current = null;
    setPlay(false);
    report(undefined);
    select(starter);
  };
  const live = settings.provider !== "Local";
  async function activate(item: Entry) {
    const { actor, patch, ride, studio } = item;
    if (studio && actor) {
      list(await roster(actor));
      describe("");
      upload(empty);
      await enter(actor);
      notify(actor.name + " joined your roster");
    } else if (patch && game.current) {
      const g = game.current;
      g.rewrite(patch, ride ? undefined : actor);
      if (ride && actor) g.board(actor);
      write("");
      setRefs(empty);
      close();
    }
  }
  async function submit(studio: boolean) {
    const text = (studio ? desc : prompt).trim(),
      images = studio ? imgs : refs;
    if (!text && !images.some(Boolean))
      return error("Add a description or a reference image first.");
    wait(true);
    error("");
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(
      () => controller.abort("timeout"),
      120000,
    );
    try {
      const key = await identity(settings, studio, text, images);
      const cached = await getEntry(key).catch(() => undefined);
      if (controller.signal.aborted) return;
      if (cached) {
        await activate(cached);
        return;
      }
      const result = live
        ? await compile(settings, text, images, studio, controller.signal, true)
        : studio
          ? {}
          : parse(text);
      if (controller.signal.aborted) return;
      const item: Entry = {
        key,
        created: Date.now(),
        studio,
        label: text.slice(0, 76) || "Image reference",
      };
      if (studio) item.actor = await summon(text, images, result);
      else {
        const ride =
          !!result.rig?.runtime?.rideable ||
          (!live &&
            /mech|robot/i.test(text) &&
            /ride|pilot|control/i.test(text));
        if (result.rig || ride || (!live && images.some(Boolean)))
          item.actor = await summon(
            text,
            images,
            result.rig ||
              (ride
                ? {
                    plan: "mech",
                    scale: /giant|huge/i.test(text) ? 4 : 1.6,
                    fly: true,
                  }
                : {}),
          );
        if (!live && !item.actor && !Object.keys(result).length) {
          const seed = [...text].reduce(
            (n, c) => (Math.imul(31, n) + c.charCodeAt(0)) | 0,
            1,
          );
          result.sky = "#" + (seed & 0xffffff).toString(16).padStart(6, "0");
          result.aura = result.sky;
          item.label = "Local tint · " + item.label;
        }
        item.ride = ride;
        if (ride) delete result.spawn;
        delete result.rig;
        item.patch = result;
      }
      if (controller.signal.aborted) return;
      await activate(item);
      if (item.label.startsWith("Local tint ·"))
        notify("Local sky tint · Use a cloud provider for custom scripts");
      try {
        await remember(item);
        setArchive(await history());
      } catch {
        notify("Played without caching · Storage unavailable");
      }
    } catch (e) {
      if (!controller.signal.aborted || controller.signal.reason === "timeout")
        error(
          controller.signal.aborted
            ? "Request timed out."
            : e instanceof Error
              ? e.message
              : "Unable to process this request.",
        );
    } finally {
      clearTimeout(timeout);
      wait(false);
    }
  }
  const drag = useRef({ id: -1, x: 0, y: 0 }),
    pad = useRef({ id: -1, x: 0, y: 0 });
  function look(e: PE) {
    const g = game.current,
      d = drag.current;
    if (!g || d.id !== e.pointerId) return;
    g.yaw -= (e.clientX - d.x) * (g.aiming ? 0.002 : 0.005);
    g.pitch = clamp(g.pitch + (e.clientY - d.y) * 0.004, -0.54, 1.24);
    d.x = e.clientX;
    d.y = e.clientY;
  }
  function joystick(e: PE) {
    const r = e.currentTarget.getBoundingClientRect();
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const x = e.clientX - r.x - r.width / 2,
      y = e.clientY - r.y - r.height / 2,
      f = Math.max(0.34 * r.width, Math.hypot(x, y));
    move([(x / f) * r.width * 0.29, (y / f) * r.width * 0.29]);
    game.current!.stick = [x / f, y / f];
  }
  function saveSettings() {
    if (draft.provider !== "Local" && !draft.key.trim())
      return error("Enter a key or use the local engine.");
    if (draft.provider === "OpenAI" && !/^https:\/\/[^/]+\//.test(draft.url))
      return error("Enter a complete HTTPS endpoint URL.");
    save({ ...draft, key: draft.key.trim() });
    close();
    notify(
      draft.provider === "Local"
        ? "Local engine enabled"
        : draft.provider + " enabled",
    );
  }
  const gameAction = (fn: (g: Game) => void) => () => {
    if (game.current) fn(game.current);
  };
  const spellDrag = useRef({ x: 0, y: 0, id: -1 });
  const activeScripts = oc.programs ?? oc.runtime?.spells;
  const mode = info?.layout || "classic";
  const fly =
    mode === "dogfight" ||
    mode === "zero" ||
    oc.fly ||
    oc.hover ||
    info?.weather === "Zero Gravity" ||
    game.current?.world.gravity === 0;
  const Weather =
    info?.weather === "Thunderstorm"
      ? CloudLightning
      : info?.weather === "Starfall"
        ? Star
        : info?.weather === "Zero Gravity"
          ? Orbit
          : info?.weather === "Crimson Eclipse" ||
              Number(info?.hour.slice(0, 2)) >= 19 ||
              Number(info?.hour.slice(0, 2)) < 6
            ? Moon
            : Sun;
  const engine = live ? settings.provider : "Local Engine";
  const titleControls = (
    <>
      <Round label="Field guide" onClick={() => show("help")}>
        <BookOpen />
      </Round>
      {document.fullscreenEnabled && (
        <Round
          label={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={() => {
            (full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
            ).catch(() => notify("Fullscreen is unavailable"));
          }}
        >
          {full ? <Minimize /> : <Maximize />}
        </Round>
      )}
      <Round label="Settings" onClick={() => show("settings")}>
        <Gear />
      </Round>
    </>
  );
  const field = (key: keyof Settings, v: string) =>
    edit({ ...draft, [key]: v });
  const form = modal === "studio";
  return (
    <main>
      <canvas
        ref={canvas}
        className={play ? "active" : ""}
        aria-label="3D sandbox"
        onPointerDown={(e) => {
          if (drag.current.id !== -1) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={look}
        onLostPointerCapture={(e) => {
          if (drag.current.id === e.pointerId) drag.current.id = -1;
        }}
        onWheel={(e) => {
          if (game.current) {
            game.current.zoom = clamp(
              game.current.zoom + e.deltaY * 0.001,
              0.45,
              3,
            );
            magnify(game.current.zoom);
          }
        }}
      />
      {!play ? (
        <section
          className="title-screen"
          style={art ? { backgroundImage: "url(" + art + ")" } : undefined}
        >
          <div className="petals">
            {Array.from({ length: 24 }, (_, i) => (
              <i
                key={i}
                style={{
                  top: ((i * 37) % 102) + "%",
                  animationDuration: 12 + (i % 8) + "s",
                  animationDelay: -i * 3.24 + "s",
                }}
              />
            ))}
          </div>
          <nav>{titleControls}</nav>
          <div className="home">
            <Crest />
            <h1>
              AETHER<span> </span>OC
            </h1>
            <div className="ornament">
              <i />
              <b>✦</b>
              <i />
            </div>
            <p>Made by Samuel JS. Fronda</p>
            <div className="start">
              <button
                className="primary"
                disabled={loading}
                onClick={() => enter()}
              >
                <span className="diamond" aria-hidden="true">
                  ✦
                </span>
                <span className="txt">
                  {loading ? "Entering…" : "Enter World"}
                </span>
                <span className="diamond" aria-hidden="true">
                  ✦
                </span>
              </button>
              <button onClick={() => show("studio")}>
                <Sparkles />
                <span className="txt">AI OC Summon</span>
              </button>
            </div>
          </div>
          <footer>
            <button onClick={() => show("settings")}>
              <i />
              {engine}
            </button>
            <span>v1.0.0</span>
          </footer>
        </section>
      ) : photo ? (
        <div className="photo">
          <Round label="Exit photo mode" onClick={() => cinematic(false)}>
            <X />
          </Round>
          <input
            aria-label="Camera zoom"
            type="range"
            min=".45"
            max="3"
            step=".01"
            value={zoom}
            onChange={(e) => {
              const v = +e.target.value;
              magnify(v);
              game.current!.zoom = v;
            }}
          />
          <Round label="Save photo" onClick={gameAction((g) => g.photoSave())}>
            <Camera />
          </Round>
        </div>
      ) : (
        <section
          className={"hud " + mode + "-hud"}
          data-layout={mode}
          data-view={oc.hud?.camera}
        >
          {(mode === "dogfight" ||
            mode === "mech" ||
            mode === "mount" ||
            mode === "zero") && (
            <>
              <div className="telemetry">
                <Gauge size={17} />
                <span>
                  {mode === "mount"
                    ? game.current?.land.mounted?.kind === "board"
                      ? "Hoverboard"
                      : "Hover-bike"
                    : mode === "mech"
                      ? "Mech"
                      : mode === "zero"
                        ? "Zero G"
                        : "Aerial"}
                </span>
                <b>{info?.velocity} m/s</b>
                <meter min="0" max="50" value={info?.velocity || 0} />
                <b>{info?.altitude} m</b>
              </div>
              {mode !== "mount" && (
                <div
                  className={"target-ring " + (info?.aiming ? "locked" : "")}
                >
                  <Crosshair />
                </div>
              )}
            </>
          )}
          {info && info.stage !== "idle" && (
            <div className="cast-status">
              {oc.spells[info.slot]?.name}
              <span>{info.stage}</span>
            </div>
          )}
          {mode === "dogfight" && (
            <div className="bank-controls">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  aria-label={d < 0 ? "Bank left" : "Bank right"}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    game.current!.bank = d;
                  }}
                  onLostPointerCapture={() => {
                    if (game.current) game.current.bank = 0;
                  }}
                >
                  {d < 0 ? <ChevronsLeft /> : <ChevronsRight />}
                </button>
              ))}
            </div>
          )}
          {(mode === "mech" || mode === "dogfight") && (
            <button
              className="aim-switch"
              aria-pressed={info?.aiming}
              onClick={gameAction((g) => (g.aiming = !g.aiming))}
            >
              <Crosshair size={17} />
              {info?.aiming ? "Wide" : "Aim"}
            </button>
          )}
          <div className="hud-left">
            <button className="profile" onClick={() => show("roster")}>
              <span>{oc.image ? <img src={oc.image} /> : <Crest />}</span>
              <div>
                <strong>
                  {oc.name} {info?.shield && <ShieldCheck size={14} />}
                </strong>
                <meter min="0" max="100" value={info?.hp ?? 100} />
                <small>{Math.round(info?.hp ?? 100)} / 100</small>
              </div>
            </button>
            <div className="weather">
              <Weather size={16} /> {info?.hour} <i /> {info?.biome} ·{" "}
              {info?.weather}
            </div>
            {fps && (
              <small>
                {info?.fps} FPS &nbsp; {info?.x}, {info?.z}
              </small>
            )}
          </div>
          <button className="imagine" onClick={() => show("imagine")}>
            <Sparkles /> Imagine <ChevronDown />
          </button>
          <nav>
            <Round label="AI OC Summon" onClick={() => show("studio")}>
              <Sparkles />
            </Round>
            <Round label="OC Roster" onClick={() => show("roster")}>
              <UsersRound />
            </Round>
            <Round label="Photo mode" onClick={() => cinematic(true)}>
              <Camera />
            </Round>
            <Round label="Settings" onClick={() => show("settings")}>
              <Gear />
            </Round>
          </nav>
          {info?.target && (
            <div className="boss">
              {info.target}
              <div>
                <i style={{ width: info.enemy * 100 + "%" }} />
              </div>
            </div>
          )}
          <div
            className="joystick"
            role="application"
            aria-label="Move"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              joystick(e);
            }}
            onPointerMove={joystick}
            onLostPointerCapture={() => {
              move([0, 0]);
              game.current!.stick = [0, 0];
            }}
          >
            <i
              style={{
                transform: "translate(" + joy[0] + "px," + joy[1] + "px)",
              }}
            />
          </div>
          <div className="spells" data-shape={oc.hud?.arrangement}>
            {oc.spells.map((s, i) => (
              <button
                key={i}
                title={s.name + " · " + (i + 1)}
                aria-label={s.name}
                style={{ color: s.color }}
                disabled={(info?.cool[i] || 0) > 0}
                onPointerDown={(e) => {
                  if (game.current?.combat.stage !== "idle") return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  spellDrag.current = {
                    id: e.pointerId,
                    x: e.clientX,
                    y: e.clientY,
                  };
                  game.current.combat.start(i, true);
                }}
                onPointerUp={(e) => {
                  const d = spellDrag.current;
                  if (d.id !== e.pointerId) return;
                  const dx = e.clientX - d.x,
                    dy = e.clientY - d.y;
                  game.current?.combat.release(
                    i,
                    Math.hypot(dx, dy) > 25 ? Math.atan2(-dx, -dy) : 0,
                  );
                }}
                onPointerCancel={() => game.current?.combat.release(i)}
                onClick={(e) => {
                  if (e.detail === 0) game.current?.cast(i);
                }}
              >
                <SpellIcon s={s} />
                {!!info?.cool[i] && <b>{Math.ceil(info.cool[i])}</b>}
                <small>{i + 1}</small>
              </button>
            ))}
            <button className="spell-label" onClick={() => show("spells")}>
              {activeScripts ? oc.name : oc.element} <span>✦</span> Spells
            </button>
          </div>
          {info?.bike && (
            <button className="ride" onClick={gameAction((g) => g.ride())}>
              {info.bike}
            </button>
          )}
          <div className="actions">
            <button
              className="slash"
              title="Slash · E"
              aria-label="Slash"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                pad.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
              }}
              onPointerUp={(e) => {
                if (pad.current.id !== e.pointerId) return;
                const dx = e.clientX - pad.current.x,
                  dy = e.clientY - pad.current.y;
                game.current!.slash(dx, dy);
              }}
            >
              <Sword />
            </button>
            <button
              className="jump"
              aria-label="Jump"
              title="Jump · Space"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const g = game.current!;
                g.lift = 1;
                g.jump();
              }}
              onLostPointerCapture={() => (game.current!.lift = 0)}
            >
              <ArrowUp />
            </button>
            <button
              className="dash"
              title="Q"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                game.current?.beginBoost();
              }}
              onLostPointerCapture={() => game.current?.endBoost()}
              onClick={(e) => {
                if (e.detail === 0) game.current?.burst();
              }}
            >
              {oc.blink ? <Zap /> : <ChevronsRight />}
              <small>
                {mode === "mech"
                  ? "Thruster"
                  : mode === "mount" || mode === "dogfight"
                    ? "Boost"
                    : oc.blink
                      ? "Blink"
                      : mode === "flight"
                        ? "Streak"
                        : "Dash"}
              </small>
            </button>
            {fly && (
              <button
                className="fly"
                title="F"
                onClick={gameAction((g) => g.flight())}
              >
                <Feather />
                <small>{info?.fly ? "Land" : oc.hover ? "Hover" : "Fly"}</small>
              </button>
            )}
            {(info?.fly || game.current?.world.gravity === 0) && (
              <button
                className="descend"
                aria-label="Descend"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  game.current!.lift = -1;
                }}
                onLostPointerCapture={() => (game.current!.lift = 0)}
              >
                <ArrowDown />
              </button>
            )}
          </div>
        </section>
      )}
      {modal && (
        <div
          className="veil"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <section
            className={"modal " + modal}
            role="dialog"
            aria-modal="true"
            aria-label={names[modal]}
          >
            <header>
              <span>✦</span>
              <h2>{names[modal]}</h2>
              <Round label="Close" onClick={close}>
                <X />
              </Round>
            </header>
            <div className="content">
              {(form || modal === "imagine") && (
                <>
                  <div className="row">
                    <button className="tag" onClick={() => show("settings")}>
                      <Settings2 />
                      {engine}
                    </button>
                    {form ? (
                      <button className="link" onClick={() => show("roster")}>
                        <UsersRound /> Roster ({saved.length})
                      </button>
                    ) : (
                      <button
                        className="link"
                        onClick={() => {
                          game.current!.rewrite({ reset: true });
                          close();
                        }}
                      >
                        <RotateCcw />
                        Reset world
                      </button>
                    )}
                  </div>
                  {form && (
                    <>
                      <h3>Reference images</h3>
                      <Slots imgs={imgs} set={upload} error={error} />
                    </>
                  )}
                  <h3>
                    {form ? "OC description & behavior" : "Rewrite your world"}
                  </h3>
                  <textarea
                    autoFocus={!form}
                    maxLength={12000}
                    value={form ? desc : prompt}
                    onChange={(e) => (form ? describe : write)(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        (e.ctrlKey || e.metaKey) &&
                        !busy
                      )
                        submit(form);
                    }}
                    placeholder={
                      form
                        ? "Kiri, a tiny silver nine-tailed fox with blue wings. She can blink and triple jump. Spells: Frost Bolt, Nova, Ward, Vortex, Meteor, Heal"
                        : "Describe weather, terrain, physics, abilities or characters…"
                    }
                  />
                  {archive.some((a) => a.studio === form) && (
                    <details className="replays">
                      <summary>Offline library</summary>
                      {archive
                        .filter((a) => a.studio === form)
                        .map((a) => (
                          <div key={a.key}>
                            <button
                              disabled={busy}
                              onClick={() =>
                                activate(a).catch(() =>
                                  error("Could not replay bundle"),
                                )
                              }
                            >
                              {a.label}
                            </button>
                            <button
                              aria-label="Forget cached request"
                              onClick={async () => {
                                await forget(a.key);
                                setArchive(await history());
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                    </details>
                  )}
                  <div className="counter">
                    {(form ? desc : prompt).length.toLocaleString()} / 12,000
                  </div>
                  {!form && (
                    <>
                      <div className="examples">
                        {examples.map((v) => (
                          <button key={v} onClick={() => write(v)}>
                            {v}
                          </button>
                        ))}
                      </div>
                      <details>
                        <summary>
                          Reference images{" "}
                          {refs.some(Boolean) ? " · attached" : ""}
                        </summary>
                        <Slots imgs={refs} set={setRefs} error={error} />
                      </details>
                    </>
                  )}
                  <p className="hint">
                    {live
                      ? "Submitting sends this description and attached images to " +
                        settings.provider +
                        ". Generated results are saved locally. One repair retry is automatic. Provider charges may apply."
                      : form
                        ? "Local mode builds a stylized rig from text and image colors and outlines. For best results, use an isolated subject on a plain background."
                        : "Runs offline. Attach references to change your form or shape a summoned character."}
                  </p>
                  {err && <p className="error">{err}</p>}
                  <button
                    className="solid"
                    disabled={busy}
                    onClick={() => submit(form)}
                  >
                    {busy ? "Creating…" : form ? "Summon & Play" : "Imagine"}
                    {form ? <Sparkles /> : <SendHorizontal />}
                  </button>
                </>
              )}
              {modal === "settings" && (
                <>
                  <div className="row">
                    <h3>Imagine engine</h3>
                    <button className="link" onClick={() => show("help")}>
                      <BookOpen />
                      Field guide
                    </button>
                  </div>
                  <div className="tabs">
                    {["Local", "Gemini", "OpenAI"].map((v) => (
                      <button
                        key={v}
                        className={draft.provider === v ? "on" : ""}
                        onClick={() =>
                          edit({
                            ...draft,
                            provider: v as Settings["provider"],
                            key: v === settings.provider ? settings.key : "",
                            model:
                              v === settings.provider ? settings.model : "",
                          })
                        }
                      >
                        {v === "OpenAI" ? "OpenAI compatible" : v}
                      </button>
                    ))}
                  </div>
                  {draft.provider === "Local" ? (
                    <p className="hint">
                      Offline procedural engine. No key, usage limits or API
                      costs.
                    </p>
                  ) : (
                    <>
                      <p className="hint">
                        Your key stays in memory for this session. Prompts and
                        images go directly to your chosen provider. Use a
                        trusted endpoint and a limited key.
                      </p>
                      {draft.provider === "OpenAI" && (
                        <label>
                          Chat completions URL
                          <input
                            value={draft.url}
                            onChange={(e) => field("url", e.target.value)}
                          />
                        </label>
                      )}
                      <label>
                        Model
                        <input
                          placeholder={
                            draft.provider === "Gemini"
                              ? "gemini-3.8-flash"
                              : "gpt-4o-mini"
                          }
                          value={draft.model}
                          onChange={(e) => field("model", e.target.value)}
                        />
                      </label>
                      <label>
                        API key
                        <input
                          type="password"
                          autoComplete="off"
                          placeholder="Paste your key"
                          value={draft.key}
                          onChange={(e) => field("key", e.target.value)}
                        />
                      </label>
                    </>
                  )}
                  <div className="wallpaper">
                    <label>
                      Title artwork
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            try {
                              const value = await readImage(file, 2048);
                              await wallpaper(value);
                              setArt(value);
                            } catch {
                              error("Unable to store image");
                            }
                        }}
                      />
                    </label>
                    {art && (
                      <button
                        className="link"
                        onClick={async () => {
                          await wallpaper("");
                          setArt("");
                        }}
                      >
                        Restore artwork
                      </button>
                    )}
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={fps}
                      onChange={(e) => stats(e.target.checked)}
                    />{" "}
                    Show FPS and coordinates
                  </label>
                  {err && <p className="error">{err}</p>}
                  <button className="solid" onClick={saveSettings}>
                    <Check />
                    Save settings
                  </button>
                  {play && (
                    <button className="link home-link" onClick={exit}>
                      <House />
                      Return to title
                    </button>
                  )}
                </>
              )}
              {modal === "roster" && (
                <>
                  <button className="solid" onClick={() => show("studio")}>
                    <Plus />
                    AI OC Summon
                  </button>
                  {[starter, ...saved].map((o) => (
                    <article key={o.id}>
                      <div className="row">
                        <div
                          className="avatar"
                          style={{ background: o.palette[0] }}
                        >
                          {o.image ? (
                            <img src={o.image} />
                          ) : (
                            <Star color={o.palette[1]} />
                          )}
                        </div>
                        <div>
                          <strong>{o.name}</strong>
                          <small>
                            {o.plan} · {o.element} · {o.scale}×
                          </small>
                        </div>
                        {o !== starter && (
                          <Round
                            label={"Delete " + o.name}
                            onClick={async () => {
                              if (
                                confirm(
                                  "Remove " +
                                    o.name +
                                    " from the saved roster?",
                                )
                              )
                                list(await roster(o.id));
                            }}
                          >
                            <Trash2 />
                          </Round>
                        )}
                      </div>
                      <div className="buttons">
                        <button onClick={() => enter(o)}>
                          {play ? "Switch" : "Play"}
                        </button>
                        {play &&
                          (["companion", "rival"] as const).map((role) => (
                            <button
                              key={role}
                              onClick={() => {
                                game.current!.spawn(o, role);
                                close();
                                notify(o.name + " · " + role);
                              }}
                            >
                              {role}
                            </button>
                          ))}
                      </div>
                    </article>
                  ))}
                </>
              )}
              {modal === "spells" &&
                oc.bindings &&
                Object.entries(oc.bindings).map(([dir, action]) => (
                  <small key={dir}>
                    Swipe {dir} on the sword to use {action}.{" "}
                  </small>
                ))}
              {modal === "spells" &&
                oc.spells.map((s, i) => (
                  <article key={i}>
                    <button
                      className="link"
                      onClick={() => {
                        close();
                        game.current!.cast(i);
                      }}
                    >
                      <SpellIcon s={s} />
                      {i + 1}. {s.name}
                    </button>
                    <small>
                      {activeScripts
                        ? activeScripts[i].charge +
                          "s charge · " +
                          activeScripts[i].duration +
                          "s active · " +
                          activeScripts[i].cooldown +
                          "s cooldown"
                        : [
                            "Channel a continuous beam with recoil",
                            "Warp through enemies with a trail of afterimages",
                            "Shield yourself for five seconds",
                            "Suspend and slow enemies in a damaging field",
                            "Launch orbiting shards in sequence",
                            /heal|bloom|mend|cure/i.test(s.name)
                              ? "Restore health"
                              : "Call an autonomous ally",
                          ][s.kind]}
                    </small>
                  </article>
                ))}
              {modal === "help" && (
                <>
                  <h3>Explore</h3>
                  <p>
                    Move with the left thumbstick or WASD. Drag the view to look
                    around. Jump with ↑ or Space, dash with Q, and fly with F if
                    your OC can. In flight, hold jump to rise or ↓ / C to
                    descend. Run into a pillar to wall-run with a compatible OC.
                  </p>
                  <h3>Control modes</h3>
                  <p>
                    Hold the dash button to streak and release for a shockwave.
                    Hold a spell to charge, then swipe to aim. In dogfight mode,
                    drag vertically while moving forward to climb or dive. Hold
                    the chevrons to bank. Tap Aim for a closer view. Say
                    “classic controls” to return to the ground layout.
                  </p>
                  <h3>Combat</h3>
                  <p>
                    Tap the sword or press E to slash forward. Swipe from the
                    sword to aim. Tap a spell or use 1–6. Crystal shards restore
                    health when broken. Tap your name to summon companions or
                    rivals.
                  </p>
                  <h3>Imagine</h3>
                  <p>
                    Press I or tap Imagine. Combine commands like “snow, sunset,
                    purple sky, 0.5x gravity, speed 2x, triple jump, spawn 2
                    rivals”. Try clear, starfall, thunderstorm, crimson eclipse
                    or zero gravity. Use “dismiss” or “reset” to start fresh.
                  </p>
                  <h3>Build and travel</h3>
                  <p>
                    Try “Go to north gate” or “Go to plains”. Summon a
                    hover-bike and tap Ride or press R. Land on a floating
                    shrine to heal, or enter a crystal forest to recharge spells
                    faster. Use “spell power 2x, cooldown 0.5x” to change
                    combat.
                  </p>
                  <h3>Make an OC</h3>
                  <p>
                    Describe a name followed by a comma, shape, limbs, colors,
                    size and movement. Add “Spells:” and six comma-separated
                    names. Use “swipe up to cast spell 4” or “swipe left to
                    blink” to bind sword gestures. Keywords like bolt, nova,
                    ward, vortex, meteor and heal determine effects. For photo
                    mode press P or tap the camera.
                  </p>
                  <button className="solid" onClick={close}>
                    Got it
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {message && <output>{message}</output>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
