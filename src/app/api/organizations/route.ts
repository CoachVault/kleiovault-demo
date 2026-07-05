import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("organizations")
      .select("id, name, slug, suggested_questions, welcome_message")
      .order("name", { ascending: true });

    if (error) throw error;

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