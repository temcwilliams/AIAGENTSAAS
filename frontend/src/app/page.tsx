"use client";
import { useEffect, useState, useRef, FormEvent } from "react";
import AuthPanel from "../components/auth-panel";
import AgentFloor from "../components/agent-floor";
import Onboarding from "../components/onboarding";
import {
  AccountActionPanel,
  EmailVerificationPanel,
  AdminAccounts,
  type AccountAction,
} from "../components/account-access";
import {
  KnowledgePanel,
  HandoffPanel,
  InferencePanel,
} from "../components/workspace-tools";
type User = {
  id: string;
  email: string;
  role: string;
  business_id: string | null;
  business_role: string;
  email_verified: boolean;
};
type Business = { id: string; name: string };
type Agent = {
  id: string;
  name: string;
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  enabled: boolean;
};
type Conv = { id: string; agent_id: string; created_at: string };
type Message = {
  role: string;
  content: string;
  sources?: { id: string; title: string }[];
};
type Lead = {
  id: string;
  name: string;
  email: string;
  notes: string;
  source?: string;
  conversation_id?: string;
};
type Usage = {
  requests: number;
  conversations: number;
  leads: number;
  prompt_tokens: number;
  completion_tokens: number;
};
type Workload = "light" | "medium" | "heavy";
type ModelProfile = { model: string; max_tokens: number };
type ModelProfiles = Record<Workload, ModelProfile>;
const workloadCopy: Record<Workload, { title: string; description: string }> = {
  light: {
    title: "Light",
    description: "Short, direct answers with the lowest usage.",
  },
  medium: {
    title: "Medium",
    description: "Balanced answers for everyday conversations.",
  },
  heavy: {
    title: "Heavy",
    description: "Long, detailed answers with the highest usage.",
  },
};
const workloadFor = (tokens: number): Workload =>
  tokens <= 512 ? "light" : tokens <= 1536 ? "medium" : "heavy";
const creativityName = (value: number) =>
  value <= 0.4
    ? "Focused"
    : value <= 1
      ? "Balanced"
      : value <= 1.5
        ? "Expressive"
        : "Highly creative";
async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!r.ok) {
    const d = await r.json();
    throw Error(
      typeof d.detail === "string" ? d.detail : "Please check your input",
    );
  }
  return r.status === 204 ? (undefined as T) : r.json();
}
const blank = {
  name: "",
  model: "",
  system_prompt:
    "You are a helpful business assistant. Be concise and accurate.",
  temperature: 0.7,
  max_tokens: 1536,
  enabled: true,
};
const navigation = [
  ["Overview", "⌂"],
  ["Agent floor", "✦"],
  ["Agents", "◎"],
  ["Knowledge", "◇"],
  ["Conversations", "◌"],
  ["Handoffs", "↗"],
  ["Leads", "＋"],
  ["Test playground", "▷"],
  ["Inference", "⌁"],
  ["Business setup", "□"],
  ["Account security", "◈"],
] as const;
export default function Home() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]),
    [bid, setBid] = useState(""),
    [tab, setTab] = useState("Overview"),
    [agents, setAgents] = useState<Agent[]>([]),
    [convs, setConvs] = useState<Conv[]>([]),
    [leads, setLeads] = useState<Lead[]>([]),
    [usage, setUsage] = useState<Usage | null>(null);
  const [accountAction, setAccountAction] = useState<AccountAction | null>(
    null,
  );
  const [captureLead, setCaptureLead] = useState(false),
    [chatNotice, setChatNotice] = useState("");
  const [edit, setEdit] = useState<Partial<Agent>>(blank),
    [workload, setWorkload] = useState<Workload>("medium"),
    [modelProfiles, setModelProfiles] = useState<ModelProfiles | null>(null),
    [modelState, setModelState] = useState<
      "idle" | "checking" | "ready" | "unavailable"
    >("idle"),
    [modelError, setModelError] = useState(""),
    [selected, setSelected] = useState(""),
    [cid, setCid] = useState(""),
    [messages, setMessages] = useState<Message[]>([]),
    [text, setText] = useState("");
  const activeBusiness = useRef(bid);
  activeBusiness.current = bid;
  const base = "/businesses/" + bid;
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    if (!bid) return;
    const [a, c, l, u] = await Promise.all([
      api<Agent[]>(base + "/agents"),
      api<Conv[]>(base + "/conversations"),
      api<Lead[]>(base + "/leads"),
      api<Usage>(base + "/usage"),
    ]);
    if (activeBusiness.current !== bid) return;
    setAgents(a);
    setConvs(c);
    setLeads(l);
    setUsage(u);
  }
  async function loadBusinesses() {
    const b = await api<Business[]>("/businesses");
    setBusinesses(b);
    setBid((old) => old || b[0]?.id || "");
  }
  useEffect(() => {
    const read = () => {
      const p = new URLSearchParams(window.location.hash.slice(1));
      const purpose = p.get("account-action");
      if (
        ["reset", "setup", "verify"].includes(purpose || "") &&
        p.get("token")
      ) {
        setAccountAction({
          purpose: purpose as AccountAction["purpose"],
          token: p.get("token")!,
        });
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
      } else if (p.has("owner-setup"))
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  async function refreshIdentity() {
    setUser(await api<User>("/auth/me"));
  }
  useEffect(() => {
    api<User>("/auth/me")
      .then((u) => {
        setUser(u);
        return loadBusinesses();
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    setAgents([]);
    setConvs([]);
    setLeads([]);
    setUsage(null);
    setCid("");
    setMessages([]);
    setSelected("");
    setEdit(blank);
    setWorkload("medium");
    setModelProfiles(null);
    setModelState("idle");
    setModelError("");
    setCaptureLead(false);
    setChatNotice("");
    run(refresh);
  }, [bid]);
  useEffect(() => {
    if (tab !== "Agents" || user?.role !== "admin" || !bid || modelProfiles)
      return;
    const c = new AbortController();
    setModelState("checking");
    setModelError("");
    api<{ reachable: boolean; profiles: Partial<ModelProfiles> }>(
      base + "/inference/check",
      "POST",
      undefined,
      c.signal,
    )
      .then((result) => {
        const profiles = result.profiles;
        if (profiles.light && profiles.medium && profiles.heavy) {
          setModelProfiles(profiles as ModelProfiles);
          setModelState("ready");
        } else {
          setModelProfiles(null);
          setModelState("unavailable");
          setModelError(
            "No installed AI models were found on the connected server.",
          );
        }
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setModelProfiles(null);
          setModelState("unavailable");
          setModelError(e.message);
        }
      });
    return () => c.abort();
  }, [tab, bid, user?.role, modelProfiles]);
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    return new FormData(e.currentTarget);
  }
  if (accountAction)
    return (
      <AccountActionPanel
        key={accountAction.token}
        action={accountAction}
        onDone={async () => {
          setAccountAction(null);
          try {
            await refreshIdentity();
            await loadBusinesses();
          } catch {
            setUser(null);
            setBid("");
            setBusinesses([]);
            setTab("Overview");
          }
        }}
      />
    );
  if (loading) return <main className="p-16">Loading workspace…</main>;
  if (!user)
    return (
      <AuthPanel
        busy={busy}
        error={error}
        submit={(path, data) =>
          run(async () => {
            const account = await api<User>(path, "POST", data);
            setUser(account);
            setTab("Overview");
            await loadBusinesses();
          })
        }
      />
    );
  const activeBusinessName =
    businesses.find((business) => business.id === bid)?.name ?? "Workspace";
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span>Agent Meadow</span>
        </div>
        <p className="sidebar-context">OPERATIONS</p>
        <nav className="app-nav" aria-label="Workspace navigation">
          {[
            ...navigation,
            ...(user.role === "admin"
              ? ([["Business settings", "⚙"]] as const)
              : []),
          ].map(([label, icon]) => (
            <button
              key={label}
              onClick={() => setTab(label)}
              className={`nav-button ${tab === label ? "active" : ""}`}
            >
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-account">
          <div className="account-line">
            <span className="account-avatar" aria-hidden="true">
              {user.email.slice(0, 2).toUpperCase()}
            </span>
            <div className="account-copy">
              <p>{user.email}</p>
              <small>{user.role} · {activeBusinessName}</small>
            </div>
          </div>
          <button
            className="quiet sidebar-signout"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("/auth/logout", "POST");
                setUser(null);
                setBid("");
                setBusinesses([]);
              })
            }
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="app-main">
        <header className="app-header">
          <div className="page-heading">
            <p className="eyebrow">{activeBusinessName}</p>
            <h1>{tab}</h1>
          </div>
          <div className="business-switcher">
            <span>Business</span>
            <select
              aria-label="Business"
              disabled={busy}
              value={bid}
              onChange={(e) => setBid(e.target.value)}
            >
              <option value="" disabled>Select a business</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        </header>
        {error && (
          <p
            role="alert"
            className="bg-red-950 text-red-200 p-4 rounded-lg mb-6"
          >
            {error}
          </p>
        )}
        {tab === "Overview" && (
          <>
            {!agents.length && (
              <section className="surface-card mb-5 flex flex-wrap items-center justify-between gap-5">
                <div>
                  <p className="eyebrow mb-2">GET STARTED</p>
                  <h2>Build your first business agent</h2>
                  <p className="text-slate-400 text-sm mt-2">
                    Add business facts, submit them for review, and publish a
                    clear first version.
                  </p>
                </div>
                <button className="btn" onClick={() => setTab("Business setup")}>
                  Begin setup →
                </button>
              </section>
            )}
            <section className="overview-hero">
              <div className="overview-hero-copy">
                <p className="eyebrow">LIVE OPERATIONS</p>
                <h2>Your agent operation,<br />in one calm view.</h2>
                <p>
                  Track conversations, watch agents work, and step in when a
                  customer needs a person—all from one secure workspace.
                </p>
              </div>
              <button className="quiet" onClick={() => setTab("Agent floor")}>
                Open Meadow Commons →
              </button>
            </section>
            <div className="metric-grid">
              {[
                ["Conversations", usage?.conversations, "◌"],
                ["Active agents", agents.filter((a) => a.enabled).length, "✦"],
                ["Captured leads", usage?.leads, "＋"],
                [
                  "Tokens used",
                  usage
                    ? (
                        usage.prompt_tokens + usage.completion_tokens
                      ).toLocaleString()
                    : 0,
                  "⌁",
                ],
              ].map(([label, value, icon]) => (
                <div key={String(label)} className="metric-card">
                  <div className="metric-top">
                    <span className="metric-label">{label}</span>
                    <span className="metric-icon" aria-hidden="true">{icon}</span>
                  </div>
                  <div className="metric-value">{value ?? "—"}</div>
                  <span className="metric-foot">All time · this workspace</span>
                </div>
              ))}
            </div>
            <div className="overview-grid">
              <section className="surface-card">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">YOUR TEAM</p>
                    <h2>Agents</h2>
                    <p>Configured for {activeBusinessName}.</p>
                  </div>
                  <button className="quiet" onClick={() => setTab("Agents")}>Manage</button>
                </div>
                {agents.length ? (
                  agents.map((a) => (
                    <div key={a.id} className="agent-row">
                      <div className="agent-identity">
                        <span className="agent-glyph" aria-hidden="true">✦</span>
                        <div>
                          <p className="agent-name">{a.name}</p>
                          <small>
                          {workloadCopy[workloadFor(a.max_tokens)].title}{" "}
                          workload
                          </small>
                        </div>
                      </div>
                      <span className={`agent-status ${a.enabled ? "ready" : ""}`}>
                        {a.enabled ? "● Ready" : "○ Paused"}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400 py-8">
                    No agents yet. Your administrator can create one.
                  </p>
                )}
              </section>
              <section className="surface-card quick-card">
                <div className="quick-icon" aria-hidden="true">▷</div>
                <p className="eyebrow">TEST & LEARN</p>
                <h2>Start a conversation.</h2>
                <p>
                  Test an agent safely. Every response and token stays attached
                  to this workspace.
                </p>
                <button className="quiet" onClick={() => setTab("Test playground")}>
                  Open playground →
                </button>
                <small>
                  {usage?.requests ?? 0} successful AI requests
                </small>
              </section>
            </div>
          </>
        )}
        {tab === "Agent floor" && (
          <AgentFloor
            key={bid}
            businessId={bid}
            canManage={user.role === "admin"}
            onCreate={() => {
              setEdit(blank);
              setWorkload("medium");
              setTab("Agents");
            }}
            onTest={(id) => {
              setSelected(id);
              setCid("");
              setMessages([]);
              setChatNotice("");
              setTab("Test playground");
            }}
            onHandoffs={() => setTab("Handoffs")}
          />
        )}
        {tab === "Knowledge" && (
          <KnowledgePanel
            key={bid}
            businessId={bid}
            canManage={user.role === "admin"}
          />
        )}
        {tab === "Handoffs" && (
          <HandoffPanel
            key={bid}
            businessId={bid}
            canManage={
              user.role === "admin" ||
              ["responder", "manager"].includes(user.business_role)
            }
          />
        )}
        {tab === "Inference" && (
          <InferencePanel
            key={bid}
            businessId={bid}
            canManage={user.role === "admin"}
          />
        )}
        {tab === "Business setup" && (
          <Onboarding
            key={bid}
            businessId={bid}
            role={user.role === "admin" ? "admin" : user.business_role}
            onPublished={async () => {
              await refresh();
              await loadBusinesses();
            }}
          />
        )}
        {tab === "Agents" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="panel">
              <h2>Agent directory</h2>
              {agents.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setEdit(a);
                    setWorkload(workloadFor(a.max_tokens));
                  }}
                  className="block text-left w-full border-b border-slate-700 py-5"
                >
                  <p>
                    {a.name} <small>{a.enabled ? "Ready" : "Paused"}</small>
                  </p>
                  <small>
                    {workloadCopy[workloadFor(a.max_tokens)].title} workload
                  </small>
                </button>
              ))}
              {!agents.length && (
                <p className="my-8 text-slate-400">No agents configured.</p>
              )}
              {user.role === "admin" && (
                <button
                  className="quiet mt-6"
                  onClick={() => {
                    setEdit(blank);
                    setWorkload("medium");
                  }}
                >
                  + New agent
                </button>
              )}
            </section>
            {user.role === "admin" && (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const profile = modelProfiles?.[workload];
                    if (!profile)
                      throw Error(
                        "Connect the AI server and install at least one model before saving an agent.",
                      );
                    await api(
                      base + "/agents" + (edit.id ? "/" + edit.id : ""),
                      edit.id ? "PUT" : "POST",
                      {
                        name: edit.name,
                        model: profile.model,
                        system_prompt: edit.system_prompt,
                        temperature: edit.temperature,
                        max_tokens: profile.max_tokens,
                        enabled: edit.enabled,
                      },
                    );
                    await refresh();
                    setEdit(blank);
                    setWorkload("medium");
                  });
                }}
              >
                <h2>{edit.id ? "Configure agent" : "Create agent"}</h2>
                <label htmlFor="agent-name">Name</label>
                <input
                  id="agent-name"
                  required
                  maxLength={120}
                  value={edit.name ?? ""}
                  onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                />
                <label htmlFor="agent-workload">Workload</label>
                <select
                  id="agent-workload"
                  value={workload}
                  onChange={(e) => setWorkload(e.target.value as Workload)}
                >
                  {(Object.keys(workloadCopy) as Workload[]).map((key) => (
                    <option key={key} value={key}>
                      {workloadCopy[key].title} —{" "}
                      {workloadCopy[key].description}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-2">
                  Agent Meadow automatically matches this workload to a model
                  installed on your server. There is no model name or manual
                  token-limit field to manage.
                </p>
                {modelState === "checking" && (
                  <p role="status" className="text-sm text-emerald-200 mt-3">
                    Checking the connected server for installed AI models…
                  </p>
                )}
                {modelState === "ready" && (
                  <p role="status" className="text-sm text-emerald-200 mt-3">
                    Installed AI models detected. Your workload will be matched
                    automatically.
                  </p>
                )}
                {modelState === "unavailable" && (
                  <p role="alert" className="text-sm text-amber-200 mt-3">
                    {modelError} Open Inference to connect the server, then
                    return here.
                  </p>
                )}
                <label htmlFor="system_prompt">Describe your agent</label>
                <textarea
                  id="system_prompt"
                  rows={5}
                  required
                  maxLength={12000}
                  placeholder="Explain the agent’s role, tone, goals, and what it should avoid."
                  value={edit.system_prompt ?? ""}
                  onChange={(e) =>
                    setEdit({ ...edit, system_prompt: e.target.value })
                  }
                />
                <label htmlFor="agent-creativity">Response creativity</label>
                <input
                  id="agent-creativity"
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={edit.temperature ?? 0.7}
                  aria-valuetext={creativityName(edit.temperature ?? 0.7)}
                  onChange={(e) =>
                    setEdit({ ...edit, temperature: Number(e.target.value) })
                  }
                />
                <div className="flex justify-between text-xs text-slate-400 mt-2">
                  <span>Focused</span>
                  <strong className="text-emerald-200">
                    {creativityName(edit.temperature ?? 0.7)}
                  </strong>
                  <span>Creative</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Focused gives steadier answers. Creative allows more variety.
                  Balanced is a good default.
                </p>
                <label>
                  <input
                    type="checkbox"
                    className="!w-auto mr-2"
                    checked={edit.enabled ?? true}
                    onChange={(e) =>
                      setEdit({ ...edit, enabled: e.target.checked })
                    }
                  />
                  Enabled
                </label>
                <button
                  disabled={busy || !bid || modelState !== "ready"}
                  className="btn mt-5"
                >
                  Save agent
                </button>
              </form>
            )}
          </div>
        )}
        {tab === "Conversations" && (
          <section className="panel">
            <h2>Conversation history</h2>
            <div className="grid lg:grid-cols-2 gap-8 mt-6">
              <div>
                {convs.map((c) => (
                  <button
                    className="block text-left border-b border-slate-800 py-4 w-full"
                    key={c.id}
                    onClick={() =>
                      run(async () => {
                        setMessages(
                          await api<Message[]>(
                            base + "/conversations/" + c.id + "/messages",
                          ),
                        );
                        setCid(c.id);
                      })
                    }
                  >
                    <p>
                      {agents.find((a) => a.id === c.agent_id)?.name ?? "Agent"}
                    </p>
                    <small>
                      {new Date(c.created_at).toLocaleString()} ·{" "}
                      {c.id.slice(0, 8)}
                    </small>
                  </button>
                ))}
                {!convs.length && <small>No conversations yet.</small>}
              </div>
              <div>
                {messages.map((m, i) => (
                  <div className="mb-4 bg-slate-800 rounded-lg p-4" key={i}>
                    <small className="uppercase">{m.role}</small>
                    <p className="whitespace-pre-wrap mt-2">{m.content}</p>
                    {m.sources?.length ? (
                      <small className="block mt-3">
                        Sources:{" "}
                        {m.sources.map((source) => source.title).join(", ")}
                      </small>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        {tab === "Leads" && (
          <section className="panel overflow-auto">
            <h2>Business leads</h2>
            <table className="mt-5">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{l.email}</td>
                    <td>
                      {l.notes}
                      <small className="block mt-1">
                        {l.source === "chat"
                          ? "Captured from chat with consent"
                          : "Added manually"}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!leads.length && (
              <p className="text-slate-400 py-8">No leads recorded.</p>
            )}
            {user.role === "admin" && (
              <form
                className="grid md:grid-cols-4 gap-3 mt-6"
                onSubmit={(e) => {
                  const d = form(e);
                  run(async () => {
                    await api(base + "/leads", "POST", Object.fromEntries(d));
                    await refresh();
                  });
                }}
              >
                <input
                  name="name"
                  aria-label="Lead name"
                  placeholder="Name"
                  required
                />
                <input
                  name="email"
                  aria-label="Lead email"
                  placeholder="Email"
                  type="email"
                  required
                />
                <input
                  name="notes"
                  aria-label="Lead notes"
                  placeholder="Notes"
                />
                <button disabled={busy || !bid} className="btn">
                  Add lead
                </button>
              </form>
            )}
          </section>
        )}
        {tab === "Test playground" && (
          <section className="panel max-w-4xl">
            <div className="flex flex-wrap gap-3 items-center">
              <select
                aria-label="Test agent"
                className="max-w-sm"
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setCid("");
                  setMessages([]);
                  setChatNotice("");
                }}
              >
                <option value="">Choose an agent</option>
                {agents
                  .filter((a) => a.enabled)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
              <button
                className="quiet"
                onClick={() => {
                  setCid("");
                  setMessages([]);
                  setChatNotice("");
                }}
              >
                New conversation
              </button>
            </div>
            <p className="text-slate-400 text-xs mt-4">
              Uses the installed AI model automatically matched to this agent’s
              workload. Local AI runs on your hardware; cloud providers may
              charge per request.
            </p>
            <div className="flex flex-wrap gap-4 items-center mt-5">
              <label className="!m-0">
                <input
                  type="checkbox"
                  className="!w-auto mr-2"
                  checked={captureLead}
                  onChange={(e) => setCaptureLead(e.target.checked)}
                />
                Save email contact details I share as a lead
              </label>
              {selected && (
                <button
                  className="quiet text-xs"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      let id = cid;
                      if (!id) {
                        id = (
                          await api<Conv>(
                            base + "/agents/" + selected + "/conversations",
                            "POST",
                          )
                        ).id;
                        setCid(id);
                      }
                      await api(
                        base + "/conversations/" + id + "/handoff",
                        "POST",
                        {
                          reason: "A person was requested from the playground",
                        },
                      );
                      setChatNotice(
                        "A team member has been requested. AI replies are paused; you can still send messages.",
                      );
                    })
                  }
                >
                  Request a person
                </button>
              )}
              {cid && (
                <button
                  className="quiet text-xs"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setMessages(
                        await api<Message[]>(
                          base + "/conversations/" + cid + "/messages",
                        ),
                      );
                    })
                  }
                >
                  Refresh replies
                </button>
              )}
            </div>
            {chatNotice && (
              <p role="status" className="text-emerald-200 text-sm mt-4">
                {chatNotice}
              </p>
            )}
            <div aria-live="polite" className="min-h-72 py-8">
              {!messages.length && (
                <div className="text-center text-slate-500 py-14">
                  ✳
                  <p className="mt-4">Start a conversation with your agent.</p>
                </div>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    "rounded-xl p-4 mb-4 whitespace-pre-wrap " +
                    (m.role === "user"
                      ? "bg-slate-800 ml-10"
                      : "bg-emerald-300/5 mr-10")
                  }
                >
                  <small className="uppercase">{m.role}</small>
                  <p className="mt-2">{m.content}</p>
                  {m.sources?.length ? (
                    <small className="block mt-3">
                      Sources:{" "}
                      {m.sources.map((source) => source.title).join(", ")}
                    </small>
                  ) : null}
                </div>
              ))}
            </div>
            <form
              className="flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  let id = cid;
                  if (!id) {
                    id = (
                      await api<Conv>(
                        base + "/agents/" + selected + "/conversations",
                        "POST",
                      )
                    ).id;
                    setCid(id);
                  }
                  const r = await api<{
                    content: string | null;
                    sources?: { id: string; title: string }[];
                    lead_captured?: boolean;
                    queued_for_human?: boolean;
                  }>(base + "/conversations/" + id + "/messages", "POST", {
                    content: text,
                    capture_lead: captureLead,
                  });
                  setMessages((m) => [
                    ...m,
                    { role: "user", content: text },
                    ...(r.content
                      ? [
                          {
                            role: "assistant",
                            content: r.content,
                            sources: r.sources,
                          },
                        ]
                      : []),
                  ]);
                  setChatNotice(
                    r.queued_for_human
                      ? "Message added to the human handoff inbox."
                      : r.lead_captured
                        ? "Contact details saved as a lead."
                        : "",
                  );
                  setText("");
                  await refresh();
                });
              }}
            >
              <input
                aria-label="Message"
                placeholder="Ask your agent a question…"
                maxLength={12000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                required
              />
              <button className="btn" disabled={busy || !selected}>
                {busy ? "Thinking…" : "Send ↑"}
              </button>
            </form>
          </section>
        )}
        {tab === "Business settings" && user.role === "admin" && (
          <AdminAccounts
            key={bid}
            businessId={bid}
            currentUserId={user.id}
            onBusinessCreated={async (id) => {
              await loadBusinesses();
              setBid(id);
            }}
            onBusinessChanged={loadBusinesses}
          />
        )}
        {tab === "Account security" && (
          <>
            <EmailVerificationPanel
              verified={user.email_verified}
              onRefresh={refreshIdentity}
            />
            <section className="panel max-w-xl">
              <h2>Change your password</h2>
              <p className="text-slate-400 text-sm mt-3">
                Changing your password signs you out on every device. Sign in
                again with your new password.
              </p>
              <form
                onSubmit={(e) => {
                  const d = form(e);
                  run(async () => {
                    await api("/auth/password", "POST", Object.fromEntries(d));
                    setUser(null);
                    setBid("");
                    setBusinesses([]);
                    setMessages([]);
                    setTab("Overview");
                  });
                }}
              >
                <label htmlFor="current-password">Current password</label>
                <input
                  id="current-password"
                  name="current_password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
                <label htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
                <button className="btn mt-5" disabled={busy}>
                  Change password and sign out
                </button>
              </form>
              <hr className="border-slate-700 my-7" />
              <h2>Sign out everywhere</h2>
              <p className="text-slate-400 text-sm my-3">
                End all your active sessions, including this one.
              </p>
              <button
                className="quiet"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("/auth/logout-all", "POST");
                    setUser(null);
                    setBid("");
                    setBusinesses([]);
                    setMessages([]);
                    setTab("Overview");
                  })
                }
              >
                Sign out on all devices
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
