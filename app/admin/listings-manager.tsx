"use client";

import Image from "next/image";
import { ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "../../lib/supabase/client";
import type { Database } from "../../types/database";

const IMAGE_BUCKET = "sky-location-listings";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

type Listing = Database["public"]["Tables"]["sky_location_listings"]["Row"];
const listingTypeLabels: Record<Listing["listing_type"], string> = {
  property: "Logement",
  room: "Chambre",
  car: "Voiture",
};
const rentalPeriodLabels: Record<Listing["rental_period"], string> = {
  hour: "heure",
  day: "jour",
  month: "mois",
};

export function ListingsManager({ listings }: { listings: Listing[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  async function addListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess("");

    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    const description = String(values.get("description") ?? "").trim();
    const location = String(values.get("location") ?? "").trim();
    const listingType = values.get("listing_type");
    const rentalPeriod = values.get("rental_period");
    const price = Number(values.get("price"));
    const image = values.get("image");

    if (listingType !== "room" && listingType !== "car") {
      setMessage("Choisissez un type d’annonce valide.");
      return;
    }
    if (rentalPeriod !== "hour" && rentalPeriod !== "day" && rentalPeriod !== "month") {
      setMessage("Choisissez une période de location valide.");
      return;
    }
    if (title.length < 3 || description.length < 10 || location.length < 2) {
      setMessage("Renseignez un titre, une description d’au moins 10 caractères et un lieu.");
      return;
    }
    if (!Number.isSafeInteger(price) || price < 1) {
      setMessage("Le tarif doit être un nombre entier positif en FCFA.");
      return;
    }
    if (!(image instanceof File) || image.size === 0) {
      setMessage("Choisissez une photo de l’annonce.");
      return;
    }
    if (!allowedImageTypes.has(image.type)) {
      setMessage("Utilisez une image au format JPG, PNG ou WEBP.");
      return;
    }
    if (image.size > MAX_IMAGE_SIZE) {
      setMessage("La photo ne doit pas dépasser 5 Mo.");
      return;
    }

    setBusy(true);
    try {
      const extension = allowedImageTypes.get(image.type);
      if (!extension) {
        setMessage("Le format de cette image n’est pas pris en charge.");
        return;
      }

      const supabase = createClient();
      const imagePath = `${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(imagePath, image, { contentType: image.type, cacheControl: "3600", upsert: false });

      if (uploadError) {
        setMessage(`La photo n’a pas pu être envoyée : ${uploadError.message}`);
        return;
      }

      const imageUrl = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(imagePath).data.publicUrl;
      const { error: insertError } = await supabase.from("sky_location_listings").insert({
        title,
        description,
        location,
        listing_type: listingType,
        rental_period: rentalPeriod,
        price_fcfa: price,
        image_url: imageUrl,
        image_path: imagePath,
        is_published: true,
      });

      if (insertError) {
        const { error: cleanupError } = await supabase.storage.from(IMAGE_BUCKET).remove([imagePath]);
        const cleanupNote = cleanupError ? " La photo temporaire n’a pas pu être supprimée." : "";
        setMessage(`L’annonce n’a pas pu être enregistrée : ${insertError.message}.${cleanupNote}`);
        return;
      }

      form.reset();
      setSuccess(`${listingTypeLabels[listingType]} publiée sur SKY-location.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur est survenue pendant l’enregistrement.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteListing(listing: Listing) {
    if (!window.confirm(`Supprimer « ${listing.title} » ?`)) return;
    setMessage("");
    setSuccess("");
    setDeletingId(listing.id);

    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("sky_location_listings")
        .delete()
        .eq("id", listing.id);

      if (deleteError) {
        setMessage(`L’annonce n’a pas pu être supprimée : ${deleteError.message}`);
        return;
      }

      const { error: imageError } = await supabase.storage.from(IMAGE_BUCKET).remove([listing.image_path]);
      setSuccess(imageError
        ? "Annonce supprimée. La photo n’a pas pu être supprimée du stockage."
        : "Annonce supprimée.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur est survenue pendant la suppression.");
    } finally {
      setDeletingId("");
    }
  }

  async function updateListing(event: FormEvent<HTMLFormElement>, listing: Listing) {
    event.preventDefault();
    setEditMessage("");
    setEditSuccess("");

    const values = new FormData(event.currentTarget);
    const location = String(values.get("location") ?? "").trim();
    const price = Number(values.get("price"));
    const availability = values.get("availability");

    if (location.length < 2 || location.length > 120) {
      setEditMessage("Le lieu doit contenir entre 2 et 120 caractères.");
      return;
    }
    if (!Number.isSafeInteger(price) || price < 1) {
      setEditMessage("Le tarif doit être un nombre entier positif en FCFA.");
      return;
    }
    if (availability !== "available" && availability !== "unavailable") {
      setEditMessage("Choisissez une disponibilité valide.");
      return;
    }

    setUpdating(true);
    try {
      const { error: updateError } = await createClient()
        .from("sky_location_listings")
        .update({
          location,
          price_fcfa: price,
          is_available: availability === "available",
        })
        .eq("id", listing.id);

      if (updateError) {
        setEditMessage(`La modification a échoué : ${updateError.message}`);
        return;
      }

      setEditingId("");
      setEditSuccess(`« ${listing.title} » a été mis à jour.`);
      router.refresh();
    } catch (error) {
      setEditMessage(error instanceof Error ? error.message : "La modification a échoué.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <>
      <section className="sky-admin-panel">
        <div className="sky-admin-panel-heading">
          <span className="sky-admin-icon"><ImagePlus size={19} /></span>
          <div><h2>Ajouter une annonce</h2><p>Publiez une chambre ou une voiture avec son tarif de location.</p></div>
        </div>
        <form className="sky-admin-form" onSubmit={(event) => void addListing(event)}>
          <label>
            Titre de l’annonce
            <input className="sky-form-input" name="title" type="text" minLength={3} maxLength={100} placeholder="Ex. Chambre à Agoè ou Toyota Corolla" required />
          </label>
          <label>
            Description
            <textarea className="sky-form-input sky-textarea" name="description" rows={4} minLength={10} maxLength={1200} placeholder="Décrivez la chambre ou le véhicule, ses équipements et ses conditions de location." required />
          </label>
          <div className="sky-admin-form-row">
            <label>
              Type d’annonce
              <select className="sky-form-input" name="listing_type" defaultValue="room" required>
                <option value="room">Chambre</option>
                <option value="car">Voiture</option>
              </select>
            </label>
            <label>
              Période de location
              <select className="sky-form-input" name="rental_period" defaultValue="month" required>
                <option value="hour">À l’heure</option>
                <option value="day">À la journée</option>
                <option value="month">Au mois</option>
              </select>
            </label>
          </div>
          <div className="sky-admin-form-row">
            <label>
              Lieu
              <input className="sky-form-input" name="location" type="text" minLength={2} maxLength={120} placeholder="Ex. Agoè, Lomé" required />
            </label>
            <label>
              Tarif (FCFA)
              <input className="sky-form-input" name="price" type="number" min={1} step={1} inputMode="numeric" placeholder="180000" required />
            </label>
          </div>
          <label>
            Photo de l’annonce (JPG, PNG ou WEBP · 5 Mo maximum)
            <input className="sky-form-input sky-file-input" name="image" type="file" accept="image/jpeg,image/png,image/webp" required />
          </label>
          {message && <p className="sky-admin-message" role="alert">{message}</p>}
          {success && <p className="sky-admin-success" role="status">{success}</p>}
          <button className="sky-admin-submit" type="submit" disabled={busy}>
            {busy ? "Publication en cours…" : "Publier l’annonce"}
          </button>
        </form>
      </section>

      <section className="sky-admin-list">
        <div className="sky-admin-list-heading">
          <h2>Annonces publiées</h2>
          <span>{listings.length}</span>
        </div>
        {listings.length === 0 ? (
          <p className="sky-admin-empty">Aucune annonce pour le moment. Ajoutez votre première chambre ou voiture ci-dessus.</p>
        ) : (
          listings.map((listing) => (
            <article className="sky-admin-listing" key={listing.id}>
              <Image src={listing.image_url} alt="" width={164} height={140} unoptimized />
              <div className="sky-admin-listing-info">
                <strong>{listing.title}</strong>
                <span>{listing.location}</span>
                <small>
                  {listingTypeLabels[listing.listing_type]} · {new Intl.NumberFormat("fr-FR").format(listing.price_fcfa)} F / {rentalPeriodLabels[listing.rental_period]}
                  {" · "}{listing.is_available ? "Disponible" : "Indisponible"}
                </small>
              </div>
              <button
                className="sky-admin-edit"
                type="button"
                onClick={() => {
                  setEditingId(editingId === listing.id ? "" : listing.id);
                  setEditMessage("");
                  setEditSuccess("");
                }}
                disabled={Boolean(deletingId) || updating}
                aria-label={`Modifier ${listing.title}`}
                aria-expanded={editingId === listing.id}
              >
                <Pencil size={16} /> Modifier
              </button>
              <button
                className="sky-admin-delete"
                type="button"
                onClick={() => void deleteListing(listing)}
                disabled={Boolean(deletingId)}
                aria-label={`Supprimer ${listing.title}`}
              >
                <Trash2 size={17} />{deletingId === listing.id ? "Suppression…" : "Supprimer"}
              </button>
              {editingId === listing.id && (
                <form className="sky-listing-edit-form" onSubmit={(event) => void updateListing(event, listing)}>
                  <label>
                    Lieu
                    <input className="sky-form-input" name="location" type="text" minLength={2} maxLength={120} defaultValue={listing.location} required />
                  </label>
                  <label>
                    Tarif (FCFA)
                    <input className="sky-form-input" name="price" type="number" min={1} step={1} inputMode="numeric" defaultValue={listing.price_fcfa} required />
                  </label>
                  <label>
                    Disponibilité
                    <select className="sky-form-input" name="availability" defaultValue={listing.is_available ? "available" : "unavailable"} required>
                      <option value="available">Disponible</option>
                      <option value="unavailable">Indisponible</option>
                    </select>
                  </label>
                  {editMessage && <p className="sky-admin-message" role="alert">{editMessage}</p>}
                  <div className="sky-listing-edit-actions">
                    <button className="sky-admin-submit" type="submit" disabled={updating}>
                      {updating ? "Enregistrement…" : "Enregistrer"}
                    </button>
                    <button className="sky-admin-cancel" type="button" onClick={() => setEditingId("")} disabled={updating}>
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))
        )}
        {editSuccess && <p className="sky-admin-success" role="status">{editSuccess}</p>}
      </section>
    </>
  );
}
