import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { openai } from "../src/lib/openai";
import { supabaseAdmin } from "../src/lib/supabaseAdmin";
import { chunkText } from "../src/lib/chunkText";

const SUPPORTED_EXTENSIONS = new Set([".txt", ".md", ".csv", ".json"]);

type SourceFile = {
  absolutePath: string;
  relativePath: string;
  fileName: string;
  extension: string;
};

function getArg(name: string, fallback?: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] || fallback;
}

const ORG_SLUG = getArg("org-slug", "coachingjd")!;
const ORG_NAME = getArg("org-name", "CoachingJD")!;
const DATA_DIR_ARG = getArg("data", "data")!;

const DATA_DIR = path.isAbsolute(DATA_DIR_ARG)
  ? DATA_DIR_ARG
  : path.join(process.cwd(), DATA_DIR_ARG);

async function fileExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function getAllFiles(directory: string): Promise<SourceFile[]> {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files: SourceFile[] = [];

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      const nestedFiles = await getAllFiles(absolutePath);
      files.push(...nestedFiles);
      continue;
    }

    if (!entry.isFile()) continue;

    const extension = path.extname(entry.name).toLowerCase();
    const relativePath = path.relative(DATA_DIR, absolutePath);

    files.push({
      absolutePath,
      relativePath,
      fileName: entry.name,
      extension,
    });
  }

  return files;
}

function getSourceType(extension: string) {
  switch (extension) {
    case ".txt":
      return "text";
    case ".md":
      return "markdown";
    case ".csv":
      return "csv";
    case ".json":
      return "json";
    default:
      return "unsupported";
  }
}

function buildDocumentTitle(file: SourceFile) {
  return file.relativePath.replace(/\\/g, "/").replace(/\.[^/.]+$/, "");
}

async function getOrCreateOrganization() {
  const { data: existingOrg, error: existingError } = await supabaseAdmin
    .from("organizations")
    .select("id, name, slug")
    .eq("slug", ORG_SLUG)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existingOrg) {
    console.log(`Organisation trouvée : ${existingOrg.name}`);
    console.log(`ID : ${existingOrg.id}`);
    return existingOrg;
  }

  const { data: newOrg, error: insertError } = await supabaseAdmin
    .from("organizations")
    .insert({
      name: ORG_NAME,
      slug: ORG_SLUG,
    })
    .select("id, name, slug")
    .single();

  if (insertError) throw insertError;

  console.log(`Organisation créée : ${newOrg.name}`);
  console.log(`ID : ${newOrg.id}`);

  return newOrg;
}

async function clearExistingData(organizationId: string) {
  console.log("");
  console.log("Nettoyage des anciennes données de cette organisation...");

  const { error: chunksError } = await supabaseAdmin
    .from("chunks")
    .delete()
    .eq("organization_id", organizationId);

  if (chunksError) throw chunksError;

  const { error: documentsError } = await supabaseAdmin
    .from("documents")
    .delete()
    .eq("organization_id", organizationId);

  if (documentsError) throw documentsError;

  console.log("Anciennes données supprimées.");
}

function enrichChunkContent(params: {
  title: string;
  file: SourceFile;
  sourceType: string;
  chunk: string;
}) {
  const normalizedPath = params.file.relativePath.replace(/\\/g, "/");

  return `
Titre du document : ${params.title}
Fichier source : ${normalizedPath}
Type de source : ${params.sourceType}
Organisation : ${ORG_NAME}

Contenu :
${params.chunk}
`.trim();
}

async function ingestFile(file: SourceFile, organizationId: string) {
  console.log("");
  console.log("--------------------------------------------------");
  console.log(`Lecture du fichier : ${file.relativePath}`);

  const rawContent = await fs.readFile(file.absolutePath, "utf8");
  const cleanedContent = rawContent.trim();

  if (!cleanedContent) {
    console.log(`Fichier ignoré, contenu vide : ${file.relativePath}`);
    return {
      documentsCreated: 0,
      chunksCreated: 0,
    };
  }

  const title = buildDocumentTitle(file);
  const sourceType = getSourceType(file.extension);

  const rawChunks = chunkText(cleanedContent);

  if (rawChunks.length === 0) {
    console.log(`Aucun chunk généré pour : ${file.relativePath}`);
    return {
      documentsCreated: 0,
      chunksCreated: 0,
    };
  }

  const enrichedChunks = rawChunks.map((chunk) =>
    enrichChunkContent({
      title,
      file,
      sourceType,
      chunk,
    })
  );

  const { data: document, error: docError } = await supabaseAdmin
    .from("documents")
    .insert({
      organization_id: organizationId,
      title,
      source_type: sourceType,
    })
    .select("id")
    .single();

  if (docError) throw docError;

  console.log(`Document créé : ${title}`);
  console.log(`Nombre de chunks : ${enrichedChunks.length}`);

  let chunksCreated = 0;

  for (let i = 0; i < enrichedChunks.length; i++) {
    const content = enrichedChunks[i];

    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: content,
      encoding_format: "float",
    });

    const embedding = embeddingResponse.data[0].embedding;

    const { error } = await supabaseAdmin.from("chunks").insert({
      organization_id: organizationId,
      document_id: document.id,
      content,
      embedding,
      metadata: {
        index: i,
        file_name: file.fileName,
        file_path: file.relativePath.replace(/\\/g, "/"),
        source_type: sourceType,
        document_title: title,
        org_slug: ORG_SLUG,
        org_name: ORG_NAME,
      },
    });

    if (error) throw error;

    chunksCreated++;
    console.log(`Chunk ${i + 1}/${enrichedChunks.length} ajouté`);
  }

  return {
    documentsCreated: 1,
    chunksCreated,
  };
}

async function main() {
  const dataDirExists = await fileExists(DATA_DIR);

  if (!dataDirExists) {
    throw new Error(`Le dossier source est introuvable : ${DATA_DIR}`);
  }

  console.log("====================================");
  console.log("Ingestion KleioVault");
  console.log("====================================");
  console.log(`Organisation : ${ORG_NAME}`);
  console.log(`Slug : ${ORG_SLUG}`);
  console.log(`Dossier source : ${DATA_DIR}`);

  const organization = await getOrCreateOrganization();

  const allFiles = await getAllFiles(DATA_DIR);

  const supportedFiles = allFiles.filter((file) =>
    SUPPORTED_EXTENSIONS.has(file.extension)
  );

  const unsupportedFiles = allFiles.filter(
    (file) => !SUPPORTED_EXTENSIONS.has(file.extension)
  );

  console.log("");
  console.log(`Fichiers trouvés : ${allFiles.length}`);
  console.log(`Fichiers supportés : ${supportedFiles.length}`);
  console.log(`Fichiers ignorés : ${unsupportedFiles.length}`);

  if (unsupportedFiles.length > 0) {
    console.log("");
    console.log("Fichiers ignorés pour l’instant :");

    for (const file of unsupportedFiles) {
      console.log(`- ${file.relativePath} (${file.extension || "sans extension"})`);
    }

    console.log("");
    console.log(
      "Note : seuls les fichiers .txt, .md, .csv et .json sont ingérés pour l’instant."
    );
  }

  if (supportedFiles.length === 0) {
    throw new Error(
      "Aucun fichier supporté trouvé. Ajoute des fichiers .txt, .md, .csv ou .json."
    );
  }

  await clearExistingData(organization.id);

  let totalDocuments = 0;
  let totalChunks = 0;

  for (const file of supportedFiles) {
    const result = await ingestFile(file, organization.id);
    totalDocuments += result.documentsCreated;
    totalChunks += result.chunksCreated;
  }

  console.log("");
  console.log("====================================");
  console.log("Ingestion terminée avec succès");
  console.log("====================================");
  console.log(`Organisation : ${organization.name}`);
  console.log(`Organisation ID : ${organization.id}`);
  console.log(`Documents créés : ${totalDocuments}`);
  console.log(`Chunks créés : ${totalChunks}`);
  console.log("");
  console.log("IMPORTANT : pour utiliser cette organisation dans le chat, mets cet ID dans DEMO_ORG_ID :");
  console.log(`DEMO_ORG_ID=${organization.id}`);
  console.log("");
}

main().catch((error) => {
  console.error("");
  console.error("Erreur ingestion :");
  console.error(error);
  process.exit(1);
});