# Hadouch Academy — Web app

React 19 · Vite · Tailwind 4 · Redux Toolkit. Design taken from the Google AI Studio prototype.

```bash
cp .env.example .env   # VITE_API_URL=http://localhost:3002/api
npm install
npm run dev            # http://localhost:5175
npm run build          # type-check + production bundle in dist/
npm run lint
```

## Structure

```
src/
  App.tsx              page switching (URL hash: #overview #courses #contact #portal), data loading
  api/client.ts        axios instance + error mapping
  app/store.ts         Redux store (session); token persisted in localStorage
  features/auth/       auth slice: sign in / restore on reload / sign out (auto on 401)
  lib/format.ts        apiRequest() (unwraps the API envelope), file download, formatters
  components/          LandingView, CatalogView, ContactView, PortalLoginView (sign in + registration), PortalWorkspace, DirectorPanel (administration) …
  i18n/translations.ts EN / FR / AR (RTL) dictionaries; choice remembered
  config/academy.ts    the center's address, phone, e-mail, Instagram, map location (fill in!)
  types/academy.ts     API contract (same file as the backend's common/types/academy.ts)
public/images/         campus photos; courses/ = course photos (Unsplash)
```

`PortalWorkspace`, `PortalLoginView`, `ContactView` and the Google Maps block are lazy-loaded, so visitors of the
landing page don't download the portal.

Google Maps: set `VITE_GOOGLE_MAPS_API_KEY`, or `GOOGLE_MAPS_API_KEY` on the backend (served by `/api/maps-config`).
