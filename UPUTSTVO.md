# Fochouse — kako da je objaviš besplatno

Ovo uputstvo te vodi od zip fajla do linka koji šalješ društvu. Sve je besplatno. Treba ti oko 30 minuta.

Imaš dva koraka:

1. **GitHub** drži kod i besplatno objavljuje aplikaciju na internetu (GitHub Pages). Posle ovog koraka aplikacija radi u **demo režimu**: svako ima svoje podatke samo u svom pregledaču.
2. **Supabase** je besplatna baza za naloge, grupe i zajedničku mapu. Posle ovog koraka svi vidite iste grupe i rang liste.

---

## 0. Šta ti treba na računaru

- **Node.js** (verzija LTS) sa [nodejs.org](https://nodejs.org). Proveri u terminalu: `node -v`.
- **Git** sa [git-scm.com](https://git-scm.com). Proveri: `git --version`.

Probaj aplikaciju kod sebe:

```bash
cd fochouse
npm install
npm run dev
```

Otvori adresu koju ispiše (npr. http://localhost:5173).

---

## 1. GitHub: kod i besplatan sajt

1. Napravi nalog na [github.com](https://github.com).
2. Gore desno klikni **+ → New repository**. Ime: `fochouse`, izaberi **Public**, ne dodaj README. Klikni **Create repository**.
3. U terminalu, u folderu projekta (zameni `TVOJ-NALOG` svojim korisničkim imenom):

   ```bash
   git init
   git add .
   git commit -m "Prva verzija Fochouse-a"
   git branch -M main
   git remote add origin https://github.com/TVOJ-NALOG/fochouse.git
   git push -u origin main
   ```

   Prvi put će te pitati da se prijaviš na GitHub (otvoriće se pregledač).
4. Na GitHub-u, u repozitorijumu: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Otvori karticu **Actions**. Posao „Deploy na GitHub Pages“ traje 1–2 minuta. Kad dobije zelenu kvačicu, aplikacija je na adresi:

   **https://TVOJ-NALOG.github.io/fochouse/**

Svaki put kad uradiš `git push`, sajt se sam osveži.

**Instalacija kao program:** otvori link u Chrome-u ili Edge-u i u adresnoj traci klikni ikonicu **Instaliraj** (ekran sa strelicom). Dobijaš Fochouse sa svojom ikonicom u Start meniju.

---

## 2. Supabase: nalozi i grupe

1. Idi na [supabase.com](https://supabase.com) → **Start your project** → prijavi se preko GitHub-a.
2. **New project**:
   - Name: `fochouse`
   - Database password: izmisli jaku lozinku i sačuvaj je (verovatno ti neće trebati)
   - Region: **Central EU (Frankfurt)**, najbliže Srbiji
   - Plan: **Free**
3. Kad se projekat napravi, levo otvori **SQL Editor → New query**. Otvori fajl `supabase/schema.sql` iz projekta, kopiraj ceo sadržaj, nalepi i klikni **Run**. Treba da piše *Success*.
4. **Isključi potvrdu mejla** (pošto nalozi nemaju pravi mejl): levo **Authentication**, pa podešavanja za **Email** prijavu, i isključi **Confirm email**. Sačuvaj.
5. Uzmi ključeve: **Project Settings → API** (negde piše **API Keys**). Trebaju ti:
   - **Project URL** (izgleda kao `https://abcd1234.supabase.co`)
   - **anon / public** ključ (ili **publishable** ključ, zavisi kako ga Supabase trenutno zove). To je javni ključ, sme da bude u aplikaciji. **Nikad ne koristi `service_role` / secret ključ.**
6. Na GitHub-u, u repozitorijumu: **Settings → Secrets and variables → Actions → kartica Variables → New repository variable**. Dodaj dve promenljive:
   - `VITE_SUPABASE_URL` = tvoj Project URL
   - `VITE_SUPABASE_ANON_KEY` = tvoj anon/publishable ključ
7. **Actions → Deploy na GitHub Pages → Run workflow** (ili samo uradi novi `git push`).

Gotovo! Na sajtu više ne piše „Demo režim“. Pravi nalog, napravi grupu i pošalji društvu link i **kod za poziv** iz stranice Grupa.

Za rad na svom računaru sa pravom bazom: kopiraj `.env.example` u `.env.local`, upiši iste dve vrednosti i pokreni `npm run dev`.

---

## Česta pitanja

**Prijatelj je zaboravio lozinku.** Pošto nema mejla, ti postavljaš novu. U Supabase-u otvori **SQL Editor** i pokreni (zameni ime i lozinku):

```sql
update auth.users
set encrypted_password = crypt('NovaLozinka123', gen_salt('bf'))
where email = 'korisnickoime@users.fochouse.app';
```

Korisničko ime piši malim slovima.

**Piše da je projekat pauziran.** Besplatni Supabase projekat se pauzira ako nedelju dana niko ne koristi aplikaciju. U Supabase kontrolnoj tabli klikni **Restore project**. Podaci ostaju.

**Hoću da promenim pravila (cene, nivoe, zaradu).** Brojevi su na dva mesta: `src/game/rules.ts` (aplikacija) i `supabase/schema.sql` (server). Promeni oba, pokreni `npm test`, pa ponovo pokreni izmenjene funkcije iz `schema.sql` u SQL Editoru.

**Hoću da obrišem sve i krenem ispočetka.** U SQL Editoru: `truncate public.groups, public.season_awards cascade; delete from auth.users;`. Pažnja: ovo briše sve naloge.
