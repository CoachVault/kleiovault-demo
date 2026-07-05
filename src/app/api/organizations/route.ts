import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");

    if (slug) {
      const { data, error } = await supabaseAdmin
        .from("organizations")
        .select("id, name, slug, suggested_questions, welcome_message")
        .eq("slug", slug)
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: `Organisation introuvable pour le slug : ${slug}` },
          { status: 404 }
        );
      }

      return NextResponse.json({
        organization: data,
      });
    }

    const { data, error } = await supabaseAdmin
      .from("organizations")
      .select("id, name, slug, suggested_questions, welcome_message")
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return NextResponse.json({
      organizations: data || [],
    });
  } catch (error) {
    console.error("Erreur chargement organisations :", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur serveur pendant le chargement des organisations.",
      },
      { status: 500 }
    );
  }
}