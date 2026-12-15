import { useState } from "react";

// Em desenvolvimento usa o proxy do Vite; em produção define VITE_SERVER_URL.
const API = import.meta.env.VITE_SERVER_URL || "";

function linkWhatsApp(nome, chave, telefone, role = "aluno") {
  const site = window.location.origin;
  const msg =
    role === "professor"
      ? `Olá ${nome}! O teu acesso de professor ao Desafio de Matemática está ativo.\n\n` +
      `A tua chave de professor: ${chave}\n` +
        `Site: ${site}\n\n` +
        `No site, clica em «Sou o professor» e escreve esta chave para criar a sala.`  +
        `Guarda esta chave, é só tua.`
      : `Olá ${nome}! O teu acesso ao Desafio de Matemática está ativo.\n\n` +
        `A tua chave de acesso: ${chave}\n` +
        `Site: ${site}\n\n` +
        `A sala abre todos os dias às 17:55 (hora de Angola). ` +
        `O código da sala envio antes de começar. Guarda esta chave, é só tua.`;
  const num = (telefone || "").replace(/\D/g, "");
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
}

export default function Admin() {
  const [pass, setPass] = useState("");
  const [entrou, setEntrou] = useState(false);
  const [role, setRole] = useState("aluno");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [nova, setNova] = useState(null);
  const [lista, setLista] = useState([]);
  const [erro, setErro] = useState("");
  const [aCarregar, setACarregar] = useState(false);

  const ehProf = role === "professor";

  async function pedir(caminho, opcoes = {}) {
    const r = await fetch(API + caminho, {
      ...opcoes,
      headers: {
        "Content-Type": "application/json",
        "x-admin": pass.trim(),
      },
    });
    if (r.status === 401) throw new Error("Password errada.");
    if (!r.ok) throw new Error("Erro no servidor.");
    return r.json();
  }

  async function entrar(e) {
    e.preventDefault();
    setErro("");
    setACarregar(true);
    try {
      setLista(await pedir("/admin/chaves"));
      setEntrou(true);
    } catch (err) {
      setErro(err.message);
    }
    setACarregar(false);
  }

  async function criar(e) {
    e.preventDefault();
    setErro("");
    if (!nome.trim()) {
      return setErro(ehProf ? "Escreve o nome do professor." : "Escreve o nome do aluno.");
    }
    setACarregar(true);
    try {
      const r = await pedir("/admin/chaves", {
        method: "POST",
        body: JSON.stringify({ nome: nome.trim(), role }),
      });
      setNova({ ...r, telefone });
      setNome("");
      setTelefone("");
      setLista(await pedir("/admin/chaves"));
    } catch (err) {
      setErro(err.message);
    }
    setACarregar(false);
  }

  async function apagar(c) {
    if (!window.confirm(`Apagar a chave de ${c.nome}?`)) return;
    setErro("");
    try {
      await pedir("/admin/chaves/" + c.chave, { method: "DELETE" });
      if (nova?.chave === c.chave) setNova(null);
      setLista(await pedir("/admin/chaves"));
    } catch (err) {
      setErro(err.message);
    }
  }

  if (!entrou) {
    return (
      <form className="join" onSubmit={entrar}>
        <h1>Administração</h1>
        <label>
          Password
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
        </label>
        {erro && <p className="err" role="alert">{erro}</p>}
        <button className="btn" type="submit" disabled={aCarregar}>
          {aCarregar ? "A entrar…" : "Entrar"}
        </button>
        <a href="/" style={{ display: "block", marginTop: 14, textAlign: "center" }}>
          ← Voltar
        </a>
      </form>
    );
  }

  return (
    <section>
      <a href="/" style={{ display: "inline-block", marginBottom: 12 }}>
        ← Voltar
      </a>

      <form className="join" onSubmit={criar}>
        <h1>Nova chave</h1>

        <div className="row" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={"btn" + (!ehProf ? "" : " ghost")}
            onClick={() => setRole("aluno")}
          >
            Aluno
          </button>
          <button
            type="button"
            className={"btn" + (ehProf ? "" : " ghost")}
            onClick={() => setRole("professor")}
          >
            Professor
          </button>
        </div>

        <label>
          {ehProf
            ? "Nome do professor"
            : "Nome do aluno (aparece na classificação)"}
          <input maxLength={20} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label>
          {ehProf ? "WhatsApp do professor" : "WhatsApp do aluno"} (opcional, ex.: 244923000000)
          <input
            inputMode="numeric"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
        </label>
        {erro && <p className="err" role="alert">{erro}</p>}
        <button className="btn" type="submit" disabled={aCarregar}>
          {ehProf ? "Criar chave de professor" : "Criar chave"}
        </button>
      </form>

      {nova && (
        <div
          style={{
            border: "3px solid var(--ink)",
            borderRadius: 14,
            padding: 16,
            marginTop: 20,
            background: "#fff",
          }}
        >
          <h2 style={{ margin: "0 0 6px" }}>
            Chave de {nova.role === "professor" ? "professor" : "aluno"} criada para {nova.nome}
          </h2>
          <p style={{ fontSize: 28, letterSpacing: 3 }}>
            <b>{nova.chave}</b>
          </p>
          <a
            className="btn"
            href={linkWhatsApp(nova.nome, nova.chave, nova.telefone || "", nova.role)}
            target="_blank"
            rel="noreferrer"
          >
            Enviar no WhatsApp
          </a>
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>Chaves criadas ({lista.length})</h2>
      <ol className="board">
        {lista.map((c) => (
          <li key={c.chave}>
            <span>
              {c.nome}
              {c.role === "professor" && (
                <small
                  style={{
                    marginLeft: 8,
                    padding: "2px 8px",
                    borderRadius: 999,
                    border: "2px solid var(--ink)",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Professor
                </small>
              )}
            </span>
            <b>{c.chave}</b>
            <a
              href={linkWhatsApp(c.nome, c.chave, "", c.role)}
              target="_blank"
              rel="noreferrer"
              title="Reenviar no WhatsApp"
            >
              📲
            </a>
            <button
              type="button"
              onClick={() => apagar(c)}
              title="Apagar chave"
              style={{ background: "none", border: 0, cursor: "pointer", fontSize: 18 }}
            >
              🗑️
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}