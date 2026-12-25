"use client";

import Image from "next/image";
import { ImagePlus, Pencil, Trash2, X } from "lucide-react";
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
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess("");

    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    const description = String(values.get("description") ?? "").trim();
    const location = String(values.get("location") ?? "").trim();
    const rawListingType = values.get("listing_type");
    const listingType = rawListingType === "property" || rawListingType === "room" || rawListingType === "car"
      ? rawListingType
      : null;
    const rawRentalPeriod = values.get("rental_period");
    const rentalPeriod = rawRentalPeriod === "hour" || rawRentalPeriod === "day" || rawRentalPeriod === "month"
      ? rawRentalPeriod
      : null;
    const price = Number(values.get("price"));
    const image = values.get("image");

    if (!listingType || (listingType === "property" && editingListing?.listing_type !== "property")) {
      setMessage("Choisissez un type d’annonce valide.");
      return;
    }
    if (!rentalPeriod) {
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
    if (!(image instanceof File)) {
      setMessage("Le fichier photo est invalide.");
      return;
    }
    if (!editingListing && image.size === 0) {
      setMessage("Choisissez une photo de l’annonce.");
      return;
    }
    if (image.size > 0 && !allowedImageTypes.has(image.type)) {
      setMessage("Utilisez une image au format JPG, PNG ou WEBP.");
      return;
    }
    if (image.size > MAX_IMAGE_SIZE) {
      setMessage("La photo ne doit pas dépasser 5 Mo.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      let imagePath: string | undefined;
      let imageUrl: string | undefined;

      if (image.size > 0) {
        const extension = allowedImageTypes.get(image.type);
        if (!extension) {
          setMessage("Le format de cette image n’est pas pris en charge.");
          return;
        }

        imagePath = `${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from(IMAGE_BUCKET)
          .upload(imagePath, image, { contentType: image.type, cacheControl: "3600", upsert: false });

        if (uploadError) {
          setMessage(`La photo n’a pas pu être envoyée : ${uploadError.message}`);
          return;
        }

        imageUrl = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(imagePath).data.publicUrl;
      }

      const listingData: Database["public"]["Tables"]["sky_location_listings"]["Update"] = {
        title,
        description,
        location,
        listing_type: listingType,
        rental_period: rentalPeriod,
        price_fcfa: price,
        ...(imagePath && imageUrl ? { image_path: imagePath, image_url: imageUrl } : {}),
      };

      if (editingListing) {
        const { error: updateError } = await supabase
          .from("sky_location_listings")
          .update(listingData)
          .eq("id", editingListing.id);

        if (updateError) {
          const cleanupError = imagePath
            ? (await supabase.storage.from(IMAGE_BUCKET).remove([imagePath])).error
            : null;
          setMessage(`L’annonce n’a pas pu être modifiée : ${updateError.message}.${cleanupError ? " La nouvelle photo temporaire n’a pas pu être supprimée." : ""}`);
          return;
        }

        const cleanupError = imagePath
          ? (await supabase.storage.from(IMAGE_BUCKET).remove([editingListing.image_path])).error
          : null;
        form.reset();
        setEditingListing(null);
        setSuccess(cleanupError
          ? "Annonce modifiée. L’ancienne photo n’a pas pu être supprimée du stockage."
          : "Annonce modifiée.");
      } else {
        if (!imagePath || !imageUrl) {
          setMessage("Choisissez une photo de l’annonce.");
          return;
        }

        const { error: insertError } = await supabase.from("sky_location_listings").insert({
          ...listingData,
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
      }

      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur est survenue pendant l’enregistrement.");
    } finally {
      setBusy(false);
    }
  }

  function startEditing(listing: Listing) {
    setMessage("");
    setSuccess("");
    setEditingListing(listing);
  }

  function cancelEditing() {
    setMessage("");
    setEditingListing(null);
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
      if (editingListing?.id === listing.id) setEditingListing(null);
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

  return (
    <>
      <section className="sky-admin-panel">
        <div className="sky-admin-panel-heading">
          <span className="sky-admin-icon"><ImagePlus size={19} /></span>
          <div>
            <h2>{editingListing ? "Modifier une annonce" : "Ajouter une annonce"}</h2>
            <p>{editingListing ? "Modifiez les informations puis enregistrez." : "Publiez une chambre ou une voiture avec son tarif de location."}</p>
          </div>
        </div>
        <form
          className="sky-admin-form"
          key={editingListing?.id ?? "new"}
          onSubmit={(event) => void saveListing(event)}
        >
          <label>
            Titre de l’annonce
            <input className="sky-form-input" name="title" type="text" minLength={3} maxLength={100} defaultValue={editingListing?.title ?? ""} placeholder="Ex. Chambre à Agoè ou Toyota Corolla" required />
          </label>
          <label>
            Description
            <textarea className="sky-form-input sky-textarea" name="description" rows={4} minLength={10} maxLength={1200} defaultValue={editingListing?.description ?? ""} placeholder="Décrivez la chambre ou le véhicule, ses équipements et ses conditions de location." required />
          </label>
          <div className="sky-admin-form-row">
            <label>
              Type d’annonce
              <select className="sky-form-input" name="listing_type" defaultValue={editingListing?.listing_type ?? "room"} required>
                {editingListing?.listing_type === "property" && <option value="property">Logement</option>}
                <option value="room">Chambre</option>
                <option value="car">Voiture</option>
              </select>
            </label>
            <label>
              Période de location
              <select className="sky-form-input" name="rental_period" defaultValue={editingListing?.rental_period ?? "month"} required>
                <option value="hour">À l’heure</option>
                <option value="day">À la journée</option>
                <option value="month">Au mois</option>
              </select>
            </label>
          </div>
          <div className="sky-admin-form-row">
            <label>
              Lieu
              <input className="sky-form-input" name="location" type="text" minLength={2} maxLength={120} defaultValue={editingListing?.location ?? ""} placeholder="Ex. Agoè, Lomé" required />
            </label>
            <label>
              Tarif (FCFA)
              <input className="sky-form-input" name="price" type="number" min={1} step={1} inputMode="numeric" defaultValue={editingListing?.price_fcfa ?? ""} placeholder="180000" required />
            </label>
          </div>
          {editingListing && (
            <div className="sky-admin-current-image">
              <Image src={editingListing.image_url} alt="" width={82} height={70} unoptimized />
              <span>Photo actuelle. Choisissez un nouveau fichier pour la remplacer.</span>
            </div>
          )}
          <label>
            {editingListing ? "Nouvelle photo (facultatif · JPG, PNG ou WEBP · 5 Mo maximum)" : "Photo de l’annonce (JPG, PNG ou WEBP · 5 Mo maximum)"}
            <input className="sky-form-input sky-file-input" name="image" type="file" accept="image/jpeg,image/png,image/webp" required={!editingListing} />
          </label>
          {message && <p className="sky-admin-message" role="alert">{message}</p>}
          {success && <p className="sky-admin-success" role="status">{success}</p>}
          <div className="sky-admin-form-actions">
            <button className="sky-admin-submit" type="submit" disabled={busy || Boolean(deletingId)}>
              {busy && <span className="sky-spinner" aria-hidden="true" />}
              {busy ? "Enregistrement…" : editingListing ? "Enregistrer les modifications" : "Publier l’annonce"}
            </button>
            {editingListing && (
              <button className="sky-admin-delete" type="button" onClick={cancelEditing} disabled={busy}>
                <X size={17} />Annuler
              </button>
            )}
          </div>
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
                <small>{listingTypeLabels[listing.listing_type]} · {new Intl.NumberFormat("fr-FR").format(listing.price_fcfa)} F / {rentalPeriodLabels[listing.rental_period]}</small>
              </div>
              <button
                className="sky-admin-delete"
                type="button"
                onClick={() => startEditing(listing)}
                disabled={Boolean(deletingId) || busy}
                aria-label={`Modifier ${listing.title}`}
              >
                <Pencil size={17} />Modifier
              </button>
              <button
                className="sky-admin-delete"
                type="button"
                onClick={() => void deleteListing(listing)}
                disabled={Boolean(deletingId) || busy}
                aria-label={`Supprimer ${listing.title}`}
              >
                {deletingId === listing.id
                  ? <span className="sky-spinner" aria-hidden="true" />
                  : <Trash2 size={17} />}
                {deletingId === listing.id ? "Suppression…" : "Supprimer"}
              </button>
            </article>
          ))
        )}
      </section>
    </>
  );
}
