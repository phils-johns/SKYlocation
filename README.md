# SKY-location

Application autonome de location immobilière, inspirée de CY-rent et habillée en café et blanc. Le catalogue et le stockage des images sont séparés de CY-rent. L’authentification reprend les comptes administrateurs existants du projet Supabase.

## Démarrage

```bash
cd SKY-location
npm install
cp .env.example .env.local
```

Renseignez les variables Supabase dans `.env.local`, puis exécutez `supabase/sky_location.sql` dans le SQL Editor du projet Supabase configuré.

```bash
npm run dev
```

La vitrine est disponible à `/` et l’administration à `/admin`. Les administrateurs se connectent avec leur numéro togolais et leur PIN existants.

## Installation de l’application

La première visite est bloquée par un écran d’installation jusqu’à ce que le navigateur confirme l’installation ou que SKY-location soit ouvert depuis son icône installée. L’application utilise le logo `public/SKYlocation.png`, un manifeste et un service worker. En production, le site doit être servi en HTTPS ; sur iPhone et iPad, l’installation se fait depuis le menu Partager de Safari.

Le script SQL crée une table `profiles` minimale si elle n’existe pas. Après avoir créé ou identifié le compte dans Supabase Authentication, accordez explicitement l’accès administrateur à son profil dans le SQL Editor :

```sql
insert into public.profiles (id, role, is_active)
select id, 'admin', true
from auth.users
where email = '22890123456@users.cytrade.app'
on conflict (id) do update
set role = 'admin', is_active = true;
```

Remplacez l’adresse par celle du compte à autoriser. Aucun compte n’obtient le rôle administrateur automatiquement.

## Données isolées

SKY-location utilise sa propre table `sky_location_listings` et son bucket public `sky-location-listings`. Les annonces CY-rent ne sont ni affichées ni modifiées par cette application. Les règles SQL réservent les actions d’administration aux comptes actifs dont le rôle est `admin`.

Variables requises :

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```
