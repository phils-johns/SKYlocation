import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Car,
  Check,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { createClient } from "../lib/supabase/server";
import type { Database } from "../types/database";

export const metadata: Metadata = {
  title: "SKY-location | Chambres et voitures à louer à Lomé",
  description: "Louez une chambre à l’heure ou au mois, et trouvez une voiture à louer à Lomé.",
};

type Listing = Database["public"]["Tables"]["sky_location_listings"]["Row"];
const listingTypeLabels: Record<Listing["listing_type"], string> = {
  property: "Logement",
  room: "Chambre",
  car: "Voiture",
};
const rentalPeriodMessages: Record<Listing["rental_period"], string> = {
  hour: "par heure",
  day: "par jour",
  month: "par mois",
};
const rentalPeriodSuffixes: Record<Listing["rental_period"], string> = {
  hour: "F / h",
  day: "F / jour",
  month: "F / mois",
};

function whatsappUrl(message: string) {
  return `https://wa.me/22879905677?text=${encodeURIComponent(message)}`;
}

export default async function HomePage() {
  let listings: Listing[] = [];
  let listingsError = "";

  try {
    const supabase = await createClient();
    const result = await supabase
      .from("sky_location_listings")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (result.error) listingsError = result.error.message;
    else listings = result.data ?? [];
  } catch (error) {
    listingsError = error instanceof Error ? error.message : "Les logements sont indisponibles.";
  }

  return (
    <main className="sky-page">
      <header className="sky-header">
        <a className="sky-brand" href="#accueil" aria-label="SKY-location, accueil">
          <Image className="sky-brand-mark" src="/SKYlocation.png" alt="" width={42} height={42} priority />
          <span>SKY<span>-location</span></span>
        </a>
        <nav className="sky-desktop-nav" aria-label="Navigation principale">
          <a href="#logements">Nos logements</a>
          <a href="#engagements">Notre accompagnement</a>
          <a className="sky-contact-link" href={whatsappUrl("Bonjour, je cherche une chambre ou une voiture avec SKY-location.")} target="_blank" rel="noopener noreferrer">
            Parlons de votre projet <ArrowUpRight size={16} />
          </a>
        </nav>
        <a className="sky-mobile-contact" href="#logements" aria-label="Découvrir les logements">
          <ArrowUpRight size={19} />
        </a>
      </header>

      <section className="sky-hero" id="accueil">
        <div className="sky-hero-copy">
          <span className="sky-overline"><span /> Votre location, tout simplement</span>
          <h1>Un lieu à vous.<br /><em>Une route à prendre.</em></h1>
          <p>Louez une chambre à l’heure ou au mois, ou trouvez une voiture pour vos déplacements à Lomé et autour.</p>
          <div className="sky-hero-actions">
            <a className="sky-primary-button" href="#logements">Explorer les annonces <ArrowRight size={18} /></a>
            <a className="sky-text-link" href="#engagements">Comment ça marche <ArrowDown size={16} /></a>
          </div>
          <div className="sky-trust-note"><ShieldCheck size={18} /><span>Des visites accompagnées, des informations claires.</span></div>
        </div>
        <div className="sky-hero-visual">
          <div className="sky-hero-photo" role="img" aria-label="Salon lumineux dans un appartement" />
          <div className="sky-photo-label">
            <span className="sky-label-icon"><MapPin size={16} /></span>
            <span><strong>Lomé, Togo</strong><small>La bonne adresse vous attend</small></span>
          </div>
          <div className="sky-floating-note"><Sparkles size={16} /><span>Un chez-vous, à votre rythme.</span></div>
        </div>
        <a className="sky-scroll-cue" href="#logements"><span /> Faites défiler</a>
      </section>

      <section className="sky-listings" id="logements">
        <div className="sky-section-heading">
          <div>
            <span className="sky-overline">Une sélection pour vous</span>
            <h2>Des chambres et voitures pour vous.</h2>
          </div>
          <a className="sky-all-link" href="#contact">Parcourir les annonces <ArrowRight size={17} /></a>
        </div>

        <div className="sky-filter-row">
          <span><MapPin size={16} /> Lomé et environs</span>
          <span><Building2 size={16} /> Chambres</span>
          <span><Car size={16} /> Voitures</span>
          <span><SlidersHorizontal size={16} /> À l’heure, au jour ou au mois</span>
        </div>

        {listingsError && (
          <p className="sky-message sky-error" role="alert">
            Les annonces n’ont pas pu être chargées : {listingsError}
          </p>
        )}
        {!listingsError && listings.length === 0 && (
          <p className="sky-message">
            Aucune annonce n’est publiée pour le moment.{" "}
            <a href={whatsappUrl("Bonjour, je souhaite être informé(e) des chambres et voitures disponibles avec SKY-location.")} target="_blank" rel="noopener noreferrer">
              Écrivez-nous sur WhatsApp.
            </a>
          </p>
        )}
        <div className="sky-listing-grid">
          {listings.map((listing) => (
            <article className="sky-listing-card" key={listing.id}>
              <a
                className="sky-listing-photo"
                href={listing.is_available
                  ? whatsappUrl(`Bonjour, je suis intéressé(e) par l’annonce « ${listing.title} » (${listingTypeLabels[listing.listing_type].toLowerCase()}) à ${listing.location}, au tarif de ${new Intl.NumberFormat("fr-FR").format(listing.price_fcfa)} F ${rentalPeriodMessages[listing.rental_period]}.`)
                  : undefined}
                target="_blank"
                rel={listing.is_available ? "noopener noreferrer" : undefined}
                aria-label={listing.is_available
                  ? `Contacter SKY-location au sujet de ${listing.title}`
                  : `${listing.title}, actuellement indisponible`}
              >
                <Image
                  className="sky-listing-image"
                  src={listing.image_url}
                  alt={`${listingTypeLabels[listing.listing_type]} : ${listing.title}`}
                  fill
                  sizes="(max-width: 640px) 90vw, (max-width: 900px) 45vw, 420px"
                  unoptimized
                />
                <span className="sky-listing-tag"><span />{listingTypeLabels[listing.listing_type]}</span>
                <span className={`sky-listing-availability${listing.is_available ? "" : " is-unavailable"}`}>
                  {listing.is_available ? "Disponible" : "Indisponible"}
                </span>
                <span className="sky-photo-arrow"><ArrowUpRight size={18} /></span>
              </a>
              <div className="sky-listing-details">
                <div className="sky-listing-location"><MapPin size={14} />{listing.location}</div>
                <h3>{listing.title}</h3>
                <p className="sky-listing-description">{listing.description}</p>
                <div className="sky-listing-bottom">
                  {listing.is_available ? (
                    <a
                      className="sky-listing-contact"
                      href={whatsappUrl(listing.listing_type === "car"
                        ? `Bonjour, je souhaite réserver la voiture « ${listing.title} » à ${listing.location}.`
                        : `Bonjour, je souhaite organiser une visite pour le logement « ${listing.title} » à ${listing.location}.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {listing.listing_type === "car" ? "Réserver" : "Demander une visite"} <ArrowUpRight size={15} />
                    </a>
                  ) : (
                    <span className="sky-listing-unavailable-note">Indisponible</span>
                  )}
                  <span className="sky-price"><strong>{new Intl.NumberFormat("fr-FR").format(listing.price_fcfa)}</strong> <small>{rentalPeriodSuffixes[listing.rental_period]}</small></span>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="sky-listing-note">Contactez SKY-location pour vérifier la disponibilité et organiser une visite ou une réservation.</p>
      </section>

      <section className="sky-approach" id="engagements">
        <div className="sky-approach-image" role="img" aria-label="Appartement accueillant et lumineux" />
        <div className="sky-approach-copy">
          <span className="sky-overline">Votre location, à votre rythme</span>
          <h2>On est là pour simplifier vos déplacements et votre recherche.</h2>
          <p>Un interlocuteur à l’écoute pour trouver une chambre ou une voiture, organiser une visite et clarifier les conditions de location.</p>
          <ul>
            <li><span><Check size={15} /></span> Des annonces présentées avec transparence</li>
            <li><span><Check size={15} /></span> Des visites selon vos disponibilités</li>
            <li><span><Check size={15} /></span> Un accompagnement à chaque étape</li>
          </ul>
          <a className="sky-primary-button" href={whatsappUrl("Bonjour, je recherche une chambre ou une voiture à louer avec SKY-location.")} target="_blank" rel="noopener noreferrer">
            Parlons de votre recherche <ArrowRight size={18} />
          </a>
        </div>
      </section>

      <section className="sky-contact" id="contact">
        <div>
          <span className="sky-overline">Il y a un endroit pour vous</span>
          <h2>Votre prochain chapitre<br /><em>commence ici.</em></h2>
        </div>
        <a className="sky-contact-button" href={whatsappUrl("Bonjour, je souhaite en savoir plus sur les annonces de location SKY-location.")} target="_blank" rel="noopener noreferrer">
          Écrivez-nous sur WhatsApp <ArrowUpRight size={18} />
        </a>
        <span className="sky-contact-decoration" aria-hidden="true">SKY</span>
      </section>

      <footer className="sky-footer">
        <a className="sky-brand" href="#accueil" aria-label="SKY-location, accueil">
          <Image className="sky-brand-mark" src="/SKYlocation.png" alt="" width={42} height={42} />
          <span>SKY<span>-location</span></span>
        </a>
        <span>Des clés pour vous sentir chez vous.</span>
        <small>
          © {new Date().getFullYear()} SKY-location · Togo
          <a className="sky-footer-admin" href="/admin">Admin</a>
        </small>
      </footer>

      <nav className="sky-dock" aria-label="Navigation rapide">
        <a className="sky-dock-current" href="#accueil"><span />Accueil</a>
        <a href="#logements">Logements</a>
        <a href="#engagements">L’agence</a>
      </nav>
    </main>
  );
}
