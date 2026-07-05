"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";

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

export default function ClientPage() {
  const params = useParams();
  const clientSlug = params?.clientSlug as string | undefined;

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [organizationLoading, setOrganizationLoading] = useState(true);
  const [selectedOrganization, setSelectedOrganization] =
    useState<Organization | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  const selectedOrganizationId = selectedOrganization?.id || "";

  const suggestedQuestions =
    selectedOrganization?.suggested_questions &&
    selectedOrganization.suggested_questions.length > 0
      ? selectedOrganization.suggested_questions
      : defaultSuggestedQuestions;

  const assistantTitle = selectedOrganization
    ? `${selectedOrganization.name} Knowledge Assistant`
    : "KleioVault Knowledge Assistant";

  useEffect(() => {
    async function loadOrganization() {
      if (!clientSlug) {
        setOrganizationLoading(false);
        setMessages([
          {
            role: "assistant",
            content: "Aucun client n’est indiqué dans le lien.",
          },
        ]);
        return;
      }

      try {
        setOrganizationLoading(true);

        const response = await fetch(
          `/api/organizations?slug=${encodeURIComponent(clientSlug)}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Organisation introuvable.");
        }

        const organization: Organization = data.organization;

        setSelectedOrganization(organization);

        setMessages([
          {
            role: "assistant",
            content:
              organization.welcome_message ||
              `Bonjour, je suis l’assistant IA ${organization.name}, propulsé par KleioVault. Je peux répondre aux questions à partir des documents et contenus de ${organization.name}.`,
          },
        ]);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Erreur inconnue.";

        setMessages([
          {
            role: "assistant",
            content: `Organisation introuvable pour ce lien : ${clientSlug}. ${errorMessage}`,
          },
        ]);
      } finally {
        setOrganizationLoading(false);
      }
    }

    loadOrganization();
  }, [clientSlug]);

  async function sendQuestion(value: string) {
    const trimmed = value.trim();

    if (!trimmed || loading || !selectedOrganizationId) {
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
        throw new Error(data.error || "Erreur inconnue.");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer || "Je n’ai pas trouvé de réponse.",
        },
      ]);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Une erreur est survenue.";

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Désolé, une erreur est survenue : ${errorMessage}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
            <div className="status-badge">
              <span className="status-dot" />
              En ligne
            </div>
          </div>
        </div>

        {organizationLoading && (
          <p className="disclaimer">Chargement de l’organisation...</p>
        )}

        <div className="suggestions">
          {suggestedQuestions.map((item) => (
            <button
              key={item}
              type="button"
              className="suggestion-chip"
              onClick={() => sendQuestion(item)}
              disabled={loading || organizationLoading || !selectedOrganizationId}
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
            disabled={loading || organizationLoading || !selectedOrganizationId}
          />

          <button
            type="submit"
            disabled={
              loading ||
              organizationLoading ||
              !question.trim() ||
              !selectedOrganizationId
            }
          >
            {loading ? "Recherche..." : "Envoyer"}
          </button>
        </form>

        <p className="disclaimer">
          Version démo : les réponses sont générées à partir de la base de
          connaissances de l’organisation associée à ce lien.
        </p>
      </section>
    </main>
  );
}