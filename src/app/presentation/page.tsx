import Link from "next/link";

const benefits = [
  {
    title: "Réduisez les questions répétitives",
    description:
      "Vos clients obtiennent des réponses instantanées à partir de vos propres contenus.",
  },
  {
    title: "Valorisez vos connaissances",
    description:
      "Vos documents, FAQ, formations, procédures et vidéos deviennent une base de connaissances intelligente.",
  },
  {
    title: "Répondez 24/7",
    description:
      "L’assistant reste disponible même le soir, la fin de semaine ou pendant vos périodes chargées.",
  },
];

const steps = [
  {
    number: "01",
    title: "On collecte vos contenus",
    description:
      "Documents, FAQ, pages web, vidéos transcrites, procédures, offres de services et réponses fréquentes.",
  },
  {
    number: "02",
    title: "On crée votre base de connaissances",
    description:
      "Les contenus sont nettoyés, structurés, découpés et importés dans une base privée.",
  },
  {
    number: "03",
    title: "Votre assistant répond",
    description:
      "Lorsqu’un client pose une question, KleioVault cherche dans vos connaissances et formule une réponse claire.",
  },
];

const useCases = [
  "Coachs et formateurs",
  "PME de services",
  "Écoles et centres de formation",
  "Agences immobilières",
  "Consultants",
  "Organismes et communautés",
];

export default function PresentationPage() {
  return (
    <main className="landing-page">
      <section className="landing-hero">
        <nav className="landing-nav">
          <div className="landing-logo">
            <span>K</span>
            <strong>KleioVault</strong>
          </div>

          <Link href="/" className="nav-demo-link">
            Voir la démo
          </Link>
        </nav>

        <div className="landing-hero-content">
          <div className="hero-copy">
            <p className="landing-eyebrow">Assistant IA clé en main</p>

            <h1>
              Transformez vos connaissances en assistant IA disponible 24/7.
            </h1>

            <p className="landing-subtitle">
              KleioVault aide les coachs, formateurs et PME à répondre
              automatiquement aux questions répétitives de leurs clients à
              partir de leurs propres documents, FAQ, formations et procédures.
            </p>

            <div className="landing-actions">
              <Link href="/" className="primary-cta">
                Tester la démo
              </Link>

              <a href="#offer" className="secondary-cta">
                Voir l’offre bêta
              </a>
            </div>

            <div className="trust-line">
              <span />
              Réponses basées sur vos contenus, avec redirection humaine quand
              l’information manque.
            </div>
          </div>

          <div className="hero-card">
            <div className="hero-card-header">
              <div>
                <p>Assistant client</p>
                <strong>CoachingJD Knowledge Assistant</strong>
              </div>
              <span>En ligne</span>
            </div>

            <div className="mock-chat">
              <div className="mock-message user">
                Quels services offre CoachingJD ?
              </div>

              <div className="mock-message assistant">
                CoachingJD accompagne les investisseurs immobiliers dans
                l’analyse de projets multilogements, la densification, la
                préparation au financement et l’analyse de rentabilité.
              </div>

              <div className="mock-message user">
                Est-ce que vous donnez des conseils fiscaux ?
              </div>

              <div className="mock-message assistant">
                Non. Pour les questions fiscales personnalisées, il faut
                consulter un professionnel qualifié.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="section-heading">
          <p className="landing-eyebrow">Pourquoi KleioVault ?</p>
          <h2>Un assistant IA qui travaille à partir de vos vraies informations.</h2>
        </div>

        <div className="benefit-grid">
          {benefits.map((benefit) => (
            <div className="benefit-card" key={benefit.title}>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section dark-section">
        <div className="section-heading">
          <p className="landing-eyebrow">Fonctionnement</p>
          <h2>Une implantation simple en trois étapes.</h2>
        </div>

        <div className="steps-grid">
          {steps.map((step) => (
            <div className="step-card" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <div className="section-heading">
          <p className="landing-eyebrow">Cas d’utilisation</p>
          <h2>Idéal pour les organisations qui répondent souvent aux mêmes questions.</h2>
        </div>

        <div className="use-case-list">
          {useCases.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </section>

      <section className="offer-section" id="offer">
        <div>
          <p className="landing-eyebrow">Offre bêta</p>
          <h2>Nous cherchons nos premiers clients pilotes.</h2>
          <p>
            Nous installons votre assistant IA personnalisé à partir de vos
            documents, FAQ et contenus. L’objectif : réduire les messages
            répétitifs et offrir une meilleure expérience à vos clients.
          </p>
        </div>

        <div className="offer-card">
          <strong>Offre bêta KleioVault</strong>

          <ul>
            <li>Diagnostic de vos questions fréquentes</li>
            <li>Structuration de votre base de connaissances</li>
            <li>Création de votre assistant IA</li>
            <li>Page de chat ou widget simple</li>
            <li>Tests et ajustements initiaux</li>
            <li>30 jours de support</li>
          </ul>

          <div className="price-box">
            <span>À partir de</span>
            <strong>497$</strong>
            <p>pour les premiers clients bêta</p>
          </div>

          <Link href="/" className="primary-cta full">
            Voir la démo maintenant
          </Link>
        </div>
      </section>
    </main>
  );
}