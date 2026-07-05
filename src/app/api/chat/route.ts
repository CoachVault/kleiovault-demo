import { NextResponse } from "next/server";
import { openai } from "@/lib/openai";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const DEFAULT_ORG_ID =
  process.env.DEMO_ORG_ID || "00000000-0000-0000-0000-000000000001";

type MatchChunk = {
  id?: string;
  document_id?: string;
  content: string;
  similarity: number;
};

type WebSource = {
  title: string;
  url: string;
};

type Organization = {
  id: string;
  name: string;
  slug: string;
};

function buildContext(chunks: Array<{ content: string; similarity: number }>) {
  return chunks
    .map((chunk, index) => {
      return `SOURCE ${index + 1} — similarité ${chunk.similarity.toFixed(3)}\n${chunk.content}`;
    })
    .join("\n\n---\n\n");
}

function extractWebSources(response: any): WebSource[] {
  const sources: WebSource[] = [];

  for (const item of response.output || []) {
    if (item.type !== "message") continue;

    for (const content of item.content || []) {
      for (const annotation of content.annotations || []) {
        if (annotation.type === "url_citation") {
          const title = annotation.title || annotation.url || "Source";
          const url = annotation.url;

          if (url && !sources.some((source) => source.url === url)) {
            sources.push({ title, url });
          }
        }
      }
    }
  }

  return sources;
}

function formatWebSources(sources: WebSource[]) {
  if (sources.length === 0) return "";

  const sourceLines = sources
    .slice(0, 5)
    .map((source, index) => {
      return `${index + 1}. ${source.title} — ${source.url}`;
    })
    .join("\n");

  return `\n\nSources Internet consultées :\n${sourceLines}`;
}

function shouldUseInternetFallback(answer: string, relevantChunksCount: number) {
  const normalizedAnswer = answer.toLowerCase();

  if (relevantChunksCount === 0) return true;

  const noAnswerSignals = [
    "je n'ai pas trouvé",
    "je n’ai pas trouvé",
    "aucune source pertinente",
    "les sources ne contiennent pas",
    "l'information n'est pas disponible",
    "l’information n’est pas disponible",
    "je ne dispose pas",
    "je ne peux pas répondre à partir des sources",
    "je ne peux répondre à partir des sources",
  ];

  return noAnswerSignals.some((signal) => normalizedAnswer.includes(signal));
}

async function resolveOrganization(params: {
  organizationId?: string;
  organizationSlug?: string;
}): Promise<Organization> {
  const organizationId = String(params.organizationId || "").trim();
  const organizationSlug = String(params.organizationSlug || "").trim();

  let query = supabaseAdmin
    .from("organizations")
    .select("id, name, slug")
    .limit(1);

  if (organizationId) {
    query = query.eq("id", organizationId);
  } else if (organizationSlug) {
    query = query.eq("slug", organizationSlug);
  } else {
    query = query.eq("id", DEFAULT_ORG_ID);
  }

  const { data, error } = await query.maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error(
      organizationSlug
        ? `Organisation introuvable avec le slug : ${organizationSlug}`
        : "Organisation introuvable."
    );
  }

  return data;
}

async function answerFromKnowledgeBase(params: {
  question: string;
  context: string;
  organization: Organization;
}) {
  const instructions = `
Tu es l'assistant IA KleioVault de l'organisation "${params.organization.name}".

Règles impératives :
- Réponds seulement avec les informations présentes dans les SOURCES internes de cette organisation.
- Les SOURCES appartiennent uniquement à l'organisation "${params.organization.name}".
- Si les SOURCES ne contiennent pas la réponse, dis clairement que tu n'as pas trouvé l'information dans la base de connaissances de l'organisation.
- N'invente jamais un prix, une promesse, une garantie, une disponibilité, une politique ou une information absente.
- Ne donne pas de conseil juridique, fiscal, financier, médical ou réglementaire personnalisé.
- Réponds en français, avec un ton professionnel, simple et rassurant.
- Réponds de façon concise, avec 3 à 6 points maximum quand c'est possible.
- Utilise des listes à puces lorsque cela rend la réponse plus claire.
- Termine par une question ou une prochaine étape utile quand c'est pertinent.
- Si la question est courte ou générale, interprète-la dans le contexte de la base de connaissances de l'organisation.
- Si une réponse partielle existe dans les sources, donne cette réponse partielle au lieu de dire immédiatement que tu n'as pas trouvé.
- Lorsque la question demande un exemple, donne un exemple concret provenant des sources.
- Ne refuse de répondre que si aucune information pertinente n’est trouvée dans les sources.
`.trim();

  const input = `
ORGANISATION :
${params.organization.name}

QUESTION UTILISATEUR :
${params.question}

SOURCES INTERNES DISPONIBLES :
${params.context || "Aucune source pertinente trouvée."}
`.trim();

  const response = await openai.responses.create({
    model: "gpt-4.1-mini",
    instructions,
    input,
    temperature: 0.2,
    max_output_tokens: 500,
  });

  return (
    response.output_text ||
    "Je n'ai pas pu générer une réponse claire à partir des informations disponibles."
  );
}

async function answerFromInternet(params: {
  question: string;
  organization: Organization;
}) {
  const instructions = `
Tu es l'assistant IA KleioVault de l'organisation "${params.organization.name}".

La base de connaissances interne de cette organisation n'a pas permis de répondre suffisamment à la question.
Tu peux utiliser Internet pour répondre.

Règles impératives :
- Commence toujours par cette phrase exacte :
"Je n'ai pas trouvé cette information dans la base de connaissances de ${params.organization.name}. Voici une réponse basée sur une recherche Internet."
- Réponds en français.
- Sois clair, prudent et professionnel.
- Mentionne clairement que l'information vient d'Internet.
- Ne donne pas de conseil juridique, fiscal, financier, médical ou réglementaire personnalisé.
- Si le sujet est juridique, fiscal, financier, réglementaire, médical ou sensible, recommande de valider avec un professionnel qualifié.
- Ne garantis jamais qu'une information Internet est suffisante pour prendre une décision importante.
- Réponds de façon concise.
`.trim();

  const response = await openai.responses.create({
    model: "gpt-4.1-mini",
    tools: [
      {
        type: "web_search",
        search_context_size: "medium",
      } as any,
    ],
    tool_choice: "auto",
    instructions,
    input: params.question,
    max_output_tokens: 700,
  });

  const sources = extractWebSources(response);
  const sourceText = formatWebSources(sources);

  return {
    answer:
      response.output_text ||
      "Je n'ai pas trouvé de réponse claire à partir de la recherche Internet.",
    sources,
    sourceText,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const question = String(body.question || "").trim();
    const organizationId = String(body.organizationId || "").trim();
    const organizationSlug = String(
      body.organizationSlug || body.slug || ""
    ).trim();

    if (!question) {
      return NextResponse.json(
        { error: "La question est obligatoire." },
        { status: 400 }
      );
    }

    const organization = await resolveOrganization({
      organizationId,
      organizationSlug,
    });

    const searchQuery = `
Organisation :
${organization.name}

Question utilisateur :
${question}

Contexte de recherche :
La question doit être interprétée dans la base de connaissances interne de l'organisation "${organization.name}".

Objectif :
Trouver les passages les plus pertinents dans les documents, FAQ, procédures, formations, services, politiques, informations pratiques, admissions, inscriptions, coûts, contacts, horaires ou contenus importés de cette organisation.

Mots-clés possibles tirés de la question :
${question}
`.trim();

    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: searchQuery,
      encoding_format: "float",
    });

    const queryEmbedding = embeddingResponse.data[0].embedding;

    const { data: matches, error: matchError } = await supabaseAdmin.rpc(
      "match_chunks",
      {
        query_embedding: queryEmbedding,
        match_count: 12,
        org_id: organization.id,
      }
    );

    if (matchError) throw matchError;

    const relevantChunks = ((matches || []) as MatchChunk[])
      .filter((match) => match.similarity >= 0.1)
      .slice(0, 8);

    const context = buildContext(relevantChunks);

    console.log("ORGANISATION :", organization.name, organization.id);
    console.log("QUESTION :", question);
    console.log(
      "MATCHES TROUVÉS :",
      ((matches || []) as MatchChunk[]).map((match) => ({
        similarity: match.similarity,
        preview: match.content?.slice(0, 160),
      }))
    );
    console.log("CHUNKS UTILISÉS :", relevantChunks.length);

    let answer = await answerFromKnowledgeBase({
      question,
      context,
      organization,
    });

    let sourceType: "knowledge_base" | "internet" = "knowledge_base";
    let webSources: WebSource[] = [];

    if (shouldUseInternetFallback(answer, relevantChunks.length)) {
      console.log("Fallback Internet activé.");

      const internetResult = await answerFromInternet({
        question,
        organization,
      });

      answer = `${internetResult.answer}${internetResult.sourceText}`;
      sourceType = "internet";
      webSources = internetResult.sources;
    }

    const { data: conversation, error: conversationError } = await supabaseAdmin
      .from("conversations")
      .insert({
        organization_id: organization.id,
        visitor_id: "demo-visitor",
      })
      .select("id")
      .single();

    if (!conversationError && conversation) {
      await supabaseAdmin.from("messages").insert([
        {
          conversation_id: conversation.id,
          role: "user",
          content: question,
          metadata: {
            organization_id: organization.id,
            organization_name: organization.name,
            organization_slug: organization.slug,
          },
        },
        {
          conversation_id: conversation.id,
          role: "assistant",
          content: answer,
          metadata: {
            source_type: sourceType,
            sources_used: relevantChunks.length,
            web_sources: webSources,
            organization_id: organization.id,
            organization_name: organization.name,
            organization_slug: organization.slug,
          },
        },
      ]);
    }

    return NextResponse.json({
      answer,
      sourceType,
      sources_used: relevantChunks.length,
      web_sources: webSources,
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
    });
  } catch (error) {
    console.error("Erreur API chat :", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur serveur pendant la génération de réponse.",
      },
      { status: 500 }
    );
  }
}
