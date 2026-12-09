# Oraciones Católicas — PWA

Versión web progresiva (PWA) de la app, instalable en iPhone, Android y escritorio, y funcional sin conexión.

## Estado

Fases 1–6 completas (la 6 a falta de firmar y subir a la App Store desde un Mac). Publicada en https://nailuj1992.github.io/OracionesCatolicas/ (tras activar GitHub Actions como fuente de Pages; ver «Despliegue»).

## Contenido (Fase 1)

Textos y estructura se generan desde el proyecto Android (fuente de verdad):

```
node scripts/extract-android-content.mjs
```

- `src/i18n/{en,es}.json` — diccionarios `clave → texto` (placeholders `%s` convertidos a `{0}`, `{1}`).
- `src/content/rosary.json` — grupos de misterios, días de la semana, claves de párrafos.
- `src/content/ninth.json` — días de la novena (16–24 dic.), consideraciones, gozos.
- `src/content/prayers.json` — oraciones fijas por pantalla (secciones → líneas).

Los archivos de `content/` sólo contienen claves, nunca texto. No editar los JSON a mano: volver a ejecutar el script.

## Desarrollo

```
npm install
npm test           # Vitest
npm run typecheck
npm run dev        # servidor local
npm run extract    # regenerar JSON desde Android
npm run assets     # imágenes Android → WebP, iconos → SVG, iconos de app desde icons/logo.psd
npm run build && npm run preview   # probar la PWA real (service worker sólo en build)
```

## Núcleo (Fase 2) — `src/core`

Lógica sin dependencias de framework, portada desde Android:

- `counter.ts` — contadores inmutables (Ave Marías, Glorias, gozos).
- `rosary.ts` / `ninth.ts` — máquinas de estado puras: `next(state)` / `back(state)` devuelven el siguiente paso o una salida (`home`, `rosaryHome`, `ninthHome`). Reemplazan `PrayerScreen` y las Activities.
- `schedule.ts` — misterios según el día de la semana; día de la novena según la fecha.
- `i18n.ts` — traducción con placeholders `{0}`, idioma por defecto inglés.
- `content.ts` — tipos y acceso a los JSON de `src/content`.

## Interfaz (Fase 3) — React

- `src/app` — navegación sobre la History API (botón atrás del navegador / gesto = «Anterior»; recargar restaura la pantalla y el contador), ajustes (idioma en `localStorage`).
- `src/ui` — pantalla base (título, fondo, barra Anterior/Siguiente, cerrar con confirmación), tarjetas, diálogos, toast.
- `src/screens` — inicio, oraciones sencillas, ajustes, Rosario y Novena.
- `public/img`, `public/icons` — imágenes copiadas del proyecto Android; iconos vectoriales convertidos a SVG.

## PWA (Fase 4)

- `vite-plugin-pwa` (Workbox): manifest, service worker que precachea toda la app (~1,7 MB, 104 archivos). Funciona sin conexión desde la primera visita.
- Actualizaciones: nunca recarga a mitad de una oración; muestra «Hay una nueva versión» con botón Actualizar.
- Instalación: en iPhone/iPad muestra cómo usar Compartir → «Agregar a inicio»; en Android/Chrome, botón Instalar. Sólo en la pantalla de inicio; se puede cerrar y no vuelve a aparecer.
- Textos sólo-web en `src/i18n/web.json` (no se generan desde Android).
- Imágenes convertidas a WebP (2,4 MB → 0,74 MB).

## Despliegue (Fase 5) — GitHub Pages

Workflow: `.github/workflows/pwa.yml`.

- En cada *pull request* que toque `pwa/`: typecheck, tests y build.
- En cada *push* a `master` o `staging` que toque `pwa/`: lo mismo, y publica **las dos ramas juntas** (Pages admite un solo sitio por repositorio y cada despliegue lo reemplaza entero). También se puede lanzar a mano (*Run workflow*).

| Rama | URL |
|---|---|
| `master` | https://nailuj1992.github.io/OracionesCatolicas/ |
| `staging` | https://nailuj1992.github.io/OracionesCatolicas/staging/ |

- La build de `staging` se hace con `VITE_CHANNEL=staging`: etiqueta «STAGING» arriba, nombre «Oraciones Católicas (staging)» / «Oraciones β» al instalarla, y su propio service worker y caché dentro de `/staging/`. Probar en local: `VITE_CHANNEL=staging npm run build`.
- El service worker de producción ignora `/staging/` (`navigateFallbackDenylist` en `vite.config.ts`), así que no sirve la app de producción en esa ruta.
- Si una rama aún no tiene `pwa/`, se publica el sitio sin ella (aviso en el log del workflow).
- Ambos sitios comparten dominio: idioma, recordatorio y aviso de instalación se comparten entre ellos.
- La app usa rutas relativas, así que funciona bajo cualquier subruta sin configuración extra.

Configuración única (hecha): *Settings → Pages → Build and deployment → Source: GitHub Actions*, y *Settings → Environments → github-pages → Deployment branches*: `master` y `staging`. (Antes Pages publicaba el README de `master`; al cambiar la fuente, esa URL pasa a servir la app.)

Los JSON de contenido y las imágenes de `public/` se versionan en Git: el CI no necesita el proyecto Android. Si cambian los textos o imágenes de Android, ejecutar `npm run extract` / `npm run assets` y hacer commit del resultado.

## App iOS (Fase 6) — Capacitor

La misma app web empaquetada como app nativa para la App Store (`ios/`, proyecto Xcode con Swift Package Manager, sin CocoaPods).

- **Capacitor 8** (Capacitor 9 exige Node 24; subir de versión cuando se actualice Node).
- Bundle ID `com.prayers.app` (igual que en Android) — `capacitor.config.ts`. Nombre bajo el icono: «Oraciones».
- Funciones nativas: vibración háptica (Taptic Engine) en cada Ave María / Gloria / gozo, y **recordatorio diario** de oración con notificación local (Ajustes → sólo dentro de la app). Sin service worker ni aviso de instalación dentro de la app.
- Icono 1024 px y *splash* opacos generados con `npm run assets` desde `icons/logo.psd`.
- CI: `.github/workflows/ios.yml` compila la app para el simulador (sin firmar) en macOS en cada cambio de `pwa/`.

### Flujo de trabajo

```
npm run ios:sync   # build web + copiar a ios/ (después de cualquier cambio)
npm run ios:open   # abrir en Xcode (sólo macOS)
```

### Publicar en la App Store (requiere Mac con Xcode y cuenta Apple Developer, 99 USD/año)

1. `npm ci && npm run ios:sync && npm run ios:open`.
2. En Xcode → *Signing & Capabilities*: elegir el *Team*; confirmar el Bundle ID.
3. Probar en un iPhone real (vibración y recordatorio no funcionan en el navegador).
4. *Product → Archive* → *Distribute App* → App Store Connect → TestFlight → revisión.

Antes de enviar a revisión:
- **Logo**: el actual reproduce el emoji «manos juntas» de Apple; Apple puede rechazar un icono que copie su arte. Sustituir `icons/logo.psd` (512 px o mayor; idealmente 1024) por un diseño propio y volver a ejecutar `npm run assets`.
- **Guía 4.2 (funcionalidad mínima)**: la app funciona sin conexión, tiene hápticos y recordatorio diario nativos; destacarlo en las notas de revisión.
- Política de privacidad: https://nailuj1992.github.io/OracionesCatolicas/privacy.html (español e inglés, `#en`; fuente en `public/privacy.html`, enlazada desde Ajustes). Sirve también para Google Play. En App Store Connect: etiqueta de privacidad «Data Not Collected». Si la app empieza a guardar o enviar algo nuevo, actualizar la página.

## Stack previsto

- Vite + TypeScript + React
- `vite-plugin-pwa` (service worker, manifest, modo offline)
- Capacitor 8 (app iOS)

## Fases

1. Extraer contenido de `../android/app/src/main/res/values*/strings.xml` y de los mappers a JSON (`src/content`, `src/i18n`).
2. Portar la máquina de estados de navegación (`PrayerScreen`) y los contadores a TypeScript, con tests.
3. Construir ~5 plantillas de pantalla reutilizables (texto de oración, contador, misterio, lista, inicio).
4. Configurar PWA: manifest, iconos, service worker, aviso "Añadir a pantalla de inicio" en iOS.
5. Desplegar (GitHub Pages / Netlify).
6. Opcional: empaquetar con Capacitor para iOS.
