import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import type { Database } from "../../types/database";
import { ListingsManager } from "./listings-manager";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = {
  title: "Administration des annonces | SKY-location",
  robots: { index: false, follow: false },
};

type Listing = Database["public"]["Tables"]["sky_location_listings"]["Row"];

export default async function AdminPage() {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch (error) {
    return (
      <main className="sky-admin-page">
        <AdminHeader />
        <section className="sky-admin-panel" role="alert">
          <h1>Configuration Supabase manquante</h1>
          <p>{error instanceof Error ? error.message : "Vérifiez les variables d’environnement."}</p>
        </section>
      </main>
    );
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") {
    return (
      <main className="sky-admin-page">
        <AdminHeader />
        <section className="sky-admin-panel" role="alert">
          <h1>Connexion indisponible</h1>
          <p>Impossible de vérifier votre session. Réessayez.</p>
          <Link href="/admin/connexion">Se connecter</Link>
        </section>
      </main>
    );
  }
  if (!authData.user) redirect("/admin/connexion");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <main className="sky-admin-page">
        <AdminHeader />
        <section className="sky-admin-panel" role="alert">
          <h1>Profil indisponible</h1>
          <p>Impossible de vérifier les droits du compte. Réessayez.</p>
          <SignOutButton />
        </section>
      </main>
    );
  }
  if (!profile || profile.role !== "admin" || !profile.is_active) {
    return (
      <main className="sky-admin-page">
        <AdminHeader />
        <section className="sky-admin-panel">
          <h1>Accès réservé</h1>
          <p>Connectez-vous avec un compte administrateur actif pour gérer les annonces.</p>
          <SignOutButton />
        </section>
      </main>
    );
  }

  const { data: rows, error: listingsError } = await supabase
    .from("sky_location_listings")
    .select("*")
    .order("created_at", { ascending: false });
  const listings: Listing[] = rows ?? [];

  return (
    <main className="sky-admin-page">
      <AdminHeader />
      <section className="sky-admin-intro">
        <span className="sky-overline">Espace administration</span>
        <h1>Gérer les annonces</h1>
        <p>Publiez des chambres et des voitures avec leurs tarifs de location.</p>
        <SignOutButton />
      </section>
      {listingsError ? (
        <section className="sky-admin-panel" role="alert">
          <h2>Les annonces n’ont pas pu être chargées</h2>
          <p>{listingsError.message}</p>
        </section>
      ) : (
        <ListingsManager listings={listings} />
      )}
    </main>
  );
}

function AdminHeader() {
  return (
    <header className="sky-admin-header">
      <Link className="sky-brand" href="/" aria-label="Accueil SKY-location">
        <Image className="sky-brand-mark" src="/SKYlocation.png" alt="" width={42} height={42} />
        <span>SKY<span>-location</span></span>
      </Link>
      <Link className="sky-admin-public-link" href="/">Voir la vitrine <span aria-hidden="true">↗</span></Link>
    </header>
  );
}
