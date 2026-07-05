"use client";

import { FormEvent, useEffect, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Organization = {
  id: string;
  name: string;
  slug: string;
  suggested_questions?: string[];
  welcome_message?: string | null;
};

const defaultSuggestedQuestions = [
  "Quels services offrez-vous ?",
  "Comment puis-je vous contacter ?",
  "Quels documents dois-je fournir ?",
  "Quels sont vos horaires ?",
  "Comment prendre rendez-vous ?",
  "Où puis-je trouver plus d’informations ?",
];

export default function Home() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  const selectedOrganization = organizations.find(
    (organization) => organization.id === selectedOrganizationId
  );

  const suggestedQuestions =
    selectedOrganization?.suggested_questions &&
    selectedOrganization.suggested_questions.length > 0
      ? selectedOrganization.suggested_questions
      : defaultSuggestedQuestions;

  const welcomeMessage =
    selectedOrganization?.welcome_message ||
    "Bonjour, je suis l’assistant IA KleioVault. Posez-moi une question à partir de la base de connaissances sélectionnée.";

  const assistantTitle = selectedOrganization
    ? `${selectedOrganization.name} Knowledge Assistant`
    : "KleioVault Knowledge Assistant";

  useEffect(() => {
    async function loadOrganizations() {
      try {
        const response = await fetch("/api/organizations");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Erreur chargement organisations");
        }

        const orgs: Organization[] = data.organizations || [];
        setOrganizations(orgs);

        if (orgs.length > 0) {
          setSelectedOrganizationId(orgs[0].id);
        }
      } catch (error) {
        console.error("Erreur organisations :", error);

        setMessages([
          {
            role: "assistant",
            content:
              "Désolé, je n’ai pas pu charger la liste des organisations.",
          },
        ]);
      }
    }

    loadOrganizations();
  }, []);

  useEffect(() => {
    if (!selectedOrganizationId) return;

    setMessages([
      {
        role: "assistant",
        content: welcomeMessage,
      },
    ]);

    setQuestion("");
  }, [selectedOrganizationId, welcomeMessage]);

  async function sendQuestion(value: string) {
    const trimmed = value.trim();
    if (!trimmed || loading) return;

    if (!selectedOrganizationId) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Veuillez d’abord sélectionner une organisation avant de poser une question.",
        },
      ]);
      return;
    }

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: trimmed,
          organizationId: selectedOrganizationId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erreur inconnue");
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer },
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Une erreur est survenue.";

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Désolé, une erreur est survenue : ${message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await sendQuestion(question);
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="brand">
          <div className="brand-icon">K</div>
          <div>
            <p className="eyebrow">KleioVault Demo</p>
            <h1>Assistant IA formé sur vos connaissances</h1>
          </div>
        </div>

        <p className="hero-description">
          Transformez vos documents, FAQ, formations et procédures en assistant
          IA capable de répondre aux questions répétitives de vos clients.
        </p>

        <div className="value-grid">
          <div className="value-card">
            <span>01</span>
            <strong>Base privée</strong>
            <p>Réponses basées sur les contenus importés dans Supabase.</p>
          </div>

          <div className="value-card">
            <span>02</span>
            <strong>Réponses contrôlées</strong>
            <p>L’assistant évite d’inventer lorsque l’information manque.</p>
          </div>

          <div className="value-card">
            <span>03</span>
            <strong>Service 24/7</strong>
            <p>Un premier niveau de support disponible en tout temps.</p>
          </div>
        </div>

        <div className="demo-note">
          <span className="pulse" />
          Démo connectée à OpenAI + Supabase pgvector
        </div>
      </section>

      <section className="chat-panel">
        <div className="chat-header">
          <div>
            <p className="eyebrow">Assistant actif</p>
            <h2>{assistantTitle}</h2>
          </div>

          <div className="chat-header-actions">
            <select
              className="org-select"
              value={selectedOrganizationId}
              onChange={(event) => setSelectedOrganizationId(event.target.value)}
              disabled={loading || organizations.length === 0}
            >
              {organizations.length === 0 ? (
                <option value="">Chargement...</option>
              ) : (
                organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))
              )}
            </select>

            <div className="status-badge">
              <span className="status-dot" />
              En ligne
            </div>
          </div>
        </div>

        <div className="suggestions">
          {suggestedQuestions.map((item) => (
            <button
              key={item}
              type="button"
              className="suggestion-chip"
              onClick={() => sendQuestion(item)}
              disabled={loading || !selectedOrganizationId}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="chat-window">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`message-row ${
                message.role === "user" ? "message-row-user" : ""
              }`}
            >
              {message.role === "assistant" && (
                <div className="avatar assistant-avatar">AI</div>
              )}

              <div
                className={`message-bubble ${
                  message.role === "user" ? "bubble-user" : "bubble-assistant"
                }`}
              >
                {message.content}
              </div>

              {message.role === "user" && (
                <div className="avatar user-avatar">Vous</div>
              )}
            </div>
          ))}

          {loading && (
            <div className="message-row">
              <div className="avatar assistant-avatar">AI</div>
              <div className="message-bubble bubble-assistant typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
        </div>

        <form className="input-area" onSubmit={handleSubmit}>
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Posez une question à l’assistant..."
            disabled={!selectedOrganizationId}
          />
          <button
            type="submit"
            disabled={loading || !question.trim() || !selectedOrganizationId}
          >
            {loading ? "Recherche..." : "Envoyer"}
          </button>
        </form>

        <p className="disclaimer">
          Version démo : les réponses sont générées à partir de la base de
          connaissances de l’organisation sélectionnée. L’assistant ne remplace
          pas un professionnel juridique, fiscal ou financier.
        </p>
      </section>
    </main>
  );
}
