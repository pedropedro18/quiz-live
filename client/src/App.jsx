import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import MathText from "./MathText.jsx";

// Em desenvolvimento usa o proxy do Vite; em produção define VITE_SERVER_URL.
const socket = io(import.meta.env.VITE_SERVER_URL || undefined);
const LETTERS = ["A", "B", "C", "D"];

function useCountdown(durationMs, key) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!durationMs) return;
    const end = Date.now() + durationMs;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [durationMs, key]);
  return left;
}

export default function App() {
  const [mode, setMode] = useState("home");
  return (
    <main className="app">
      <header className="brand">
        <span className="mark">∑</span> Desafio de Matemática
      </header>
      {mode === "home" && (
        <section className="home">
          <h1>Quem resolve mais rápido?</h1>
          <p className="lead">O professor abre uma sala, os alunos entram com o código e respondem ao mesmo tempo.</p>
          <div className="row">
            <button className="btn" onClick={() => setMode("player")}>Entrar numa sala</button>
            <button className="btn ghost" onClick={() => setMode("host")}>Criar uma sala</button>
          </div>
        </section>
      )}
      {mode === "host" && <Host />}
      {mode === "player" && <Player />}
    </main>
  );
}

/* ---------------- Professor ---------------- */

function Host() {
  const [code, setCode] = useState("");
  const [players, setPlayers] = useState([]);
  const [phase, setPhase] = useState("lobby");
  const [q, setQ] = useState(null);
  const [answered, setAnswered] = useState(0);
  const [res, setRes] = useState(null);
  const [fin, setFin] = useState(null);
  const left = useCountdown(q?.durationMs, q?.index);

  useEffect(() => {
    socket.emit("host:create", null, (r) => setCode(r.code));
    const onQuestion = (d) => { setQ(d); setAnswered(0); setPhase("question"); };
    const onResults = (d) => { setRes(d); setPhase("results"); };
    const onFinal = (d) => { setFin(d); setPhase("final"); };
    socket.on("players", setPlayers);
    socket.on("question", onQuestion);
    socket.on("answered", setAnswered);
    socket.on("results", onResults);
    socket.on("final", onFinal);
    return () => {
      socket.off("players", setPlayers);
      socket.off("question", onQuestion);
      socket.off("answered", setAnswered);
      socket.off("results", onResults);
      socket.off("final", onFinal);
    };
  }, []);

  if (phase === "lobby") {
    return (
      <section>
        <p className="lead">Os alunos entram com este código:</p>
        <div className="code">{code || "······"}</div>
        <h2>{players.length} {players.length === 1 ? "aluno na sala" : "alunos na sala"}</h2>
        <div className="chips">
          {players.map((n) => <span className="chip" key={n}>{n}</span>)}
        </div>
        <button className="btn" disabled={players.length === 0} onClick={() => socket.emit("host:start")}>
          Começar competição
        </button>
      </section>
    );
  }

  if (phase === "question" && q) {
    return (
      <section>
        <div className="meta">
          <span>Questão {q.index + 1} de {q.total}</span>
          <span className="timer">{left}s</span>
        </div>
        <h1 className="question"><MathText>{q.text}</MathText></h1>
        <div className="opts">
          {q.options.map((o, i) => (
            <div className="opt" data-i={i} key={i}>
              <b>{LETTERS[i]}</b> <MathText>{o}</MathText>
            </div>
          ))}
        </div>
        <div className="row spread">
          <span>{answered} de {players.length} responderam</span>
          <button className="btn ghost" onClick={() => socket.emit("host:skip")}>Mostrar resultado</button>
        </div>
      </section>
    );
  }

  if (phase === "results" && q && res) {
    const max = Math.max(1, ...res.counts);
    const last = q.index + 1 === q.total;
    return (
      <section>
        <div className="meta"><span>Questão {q.index + 1} de {q.total}</span></div>
        <h2 className="question small"><MathText>{q.text}</MathText></h2>
        <div className="bars">
          {q.options.map((o, i) => (
            <div className={"bar" + (i === res.correct ? " right" : "")} data-i={i} key={i}>
              <div className="fill" style={{ height: `${(res.counts[i] / max) * 100}%` }} />
              <span className="n">{res.counts[i]}</span>
              <span className="lbl"><b>{LETTERS[i]}</b> <MathText>{o}</MathText></span>
            </div>
          ))}
        </div>
        <h2>Classificação</h2>
        <ol className="board">
          {res.top.map((p) => (
            <li key={p.name}><span>{p.name}</span><b>{p.score}</b></li>
          ))}
        </ol>
        <button className="btn" onClick={() => socket.emit("host:next")}>
          {last ? "Ver pódio" : "Próxima questão"}
        </button>
      </section>
    );
  }

  if (phase === "final" && fin) {
    return (
      <section>
        <h1>Pódio</h1>
        <ol className="podium">
          {fin.podium.map((p, i) => (
            <li key={p.name} data-place={i + 1}>
              <span className="place">{i + 1}º</span>
              <span>{p.name}</span>
              <b>{p.score}</b>
            </li>
          ))}
        </ol>
        {fin.top.length > 3 && (
          <ol className="board" start={4}>
            {fin.top.slice(3).map((p) => (
              <li key={p.name}><span>{p.name}</span><b>{p.score}</b></li>
            ))}
          </ol>
        )}
        <button className="btn ghost" onClick={() => window.location.reload()}>Nova competição</button>
      </section>
    );
  }

  return null;
}
function Host() {
  const [roster, setRoster] = useState({ state: "lobby", players: [] });

  useEffect(() => {
    socket.on("roster", setRoster);
    return () => socket.off("roster", setRoster);
  }, []);

  return (
    <div className="host-layout">
      <HostMain />
      <Roster roster={roster} />
    </div>
  );
}

function Roster({ roster }) {
  const asking = roster.state === "question";
  const lobby = roster.state === "lobby";
  const answered = roster.players.filter((p) => p.answered).length;

  return (
    <aside className="roster" aria-label="Alunos na competição">
      <h2>Alunos ({roster.players.length})</h2>
      {asking && (
        <p className="roster-sub">
          {answered} de {roster.players.length} já responderam
        </p>
      )}
      {roster.players.length === 0 && <p className="roster-sub">Ainda ninguém entrou.</p>}
      <ol>
        {roster.players.map((p, i) => (
          <li key={p.name} className={asking && p.answered ? "done" : ""}>
            {!lobby && <span className="pos">{i + 1}</span>}
            <span className="nm">{p.name}</span>
            {!lobby && <b>{p.score}</b>}
            {asking && (
              <span className="st" title={p.answered ? "Já respondeu" : "Ainda a pensar"}>
                {p.answered ? "✓" : "…"}
              </span>
            )}
          </li>
        ))}
      </ol>
    </aside>
  );
}
/* ---------------- Aluno ---------------- */

function Player() {
  const [stage, setStage] = useState("join");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [q, setQ] = useState(null);
  const [picked, setPicked] = useState(null);
  const [me, setMe] = useState(null);
  const [fin, setFin] = useState(null);
  const left = useCountdown(q?.durationMs, q?.index);

  useEffect(() => {
    const onQuestion = (d) => { setQ(d); setPicked(null); setMe(null); setStage("question"); };
    const onYou = (d) => { setMe(d); setStage("result"); };
    const onFinal = (d) => { setFin(d); setStage("final"); };
    const onClosed = () => { setErr("O professor encerrou a sala."); setStage("join"); };
    socket.on("question", onQuestion);
    socket.on("you", onYou);
    socket.on("final", onFinal);
    socket.on("room:closed", onClosed);
    return () => {
      socket.off("question", onQuestion);
      socket.off("you", onYou);
      socket.off("final", onFinal);
      socket.off("room:closed", onClosed);
    };
  }, []);

  function join(e) {
    e.preventDefault();
    setErr("");
    socket.emit("player:join", { code: code.trim(), name: name.trim() }, (r) => {
      if (r.ok) setStage("wait");
      else setErr(r.error);
    });
  }

  function answer(i) {
    if (picked !== null) return;
    setPicked(i);
    socket.emit("player:answer", { choice: i });
  }

  if (stage === "join") {
    return (
      <form className="join" onSubmit={join}>
        <h1>Entrar na sala</h1>
        <label>
          Código da sala
          <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <label>
          O teu nome
          <input maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" type="submit">Entrar</button>
      </form>
    );
  }

  if (stage === "wait") {
    return (
      <section className="center">
        <h1>Estás dentro, {name}!</h1>
        <p className="lead">Aguarda o professor começar a competição.</p>
      </section>
    );
  }

  if (stage === "question" && q) {
    return (
      <section>
        <div className="meta">
          <span>Questão {q.index + 1} de {q.total}</span>
          <span className="timer">{left}s</span>
        </div>
        <h2 className="question small"><MathText>{q.text}</MathText></h2>
        {picked === null ? (
          <div className="opts">
            {q.options.map((o, i) => (
              <button className="opt" data-i={i} key={i} onClick={() => answer(i)}>
                <b>{LETTERS[i]}</b> <MathText>{o}</MathText>
              </button>
            ))}
          </div>
        ) : (
          <p className="lead center">Resposta enviada. Aguarda os outros alunos…</p>
        )}
      </section>
    );
  }

  if (stage === "result" && me) {
    return (
      <section className="center">
        <h1>{!me.answered ? "Sem resposta" : me.correct ? "Certo!" : "Errado"}</h1>
        {me.correct && <p className="points">+{me.points}</p>}
        <p className="lead">{me.score} pontos · {me.rank}º lugar de {me.total}</p>
        <p>Aguarda a próxima questão.</p>
      </section>
    );
  }

  if (stage === "final" && fin) {
    return (
      <section className="center">
        <h1>{fin.you ? `${fin.you.rank}º lugar` : "Fim"}</h1>
        {fin.you && <p className="lead">{fin.you.score} pontos · {fin.you.total} participantes</p>}
        <button className="btn ghost" onClick={() => window.location.reload()}>Sair</button>
      </section>
    );
  }

  return null;
}
