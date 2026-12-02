# Mercado: tus sitios favoritos, mejor que en Google Maps

Ficha del Explorador de mercado, 2 de diciembre de 2026. Todo procede de extractos de búsqueda: no se pudieron abrir las páginas.

## En una frase
Mercado poblado (Mapstr, Corner, Beli, Atly, Wanderlog y una oleada 2025-26 de apps «comparte un reel y sale el pin»); Google no da API para leer guardados y en noviembre de 2026 añadió búsqueda con Gemini en las listas.

## Quién lo hace ya
| App | Qué hace | Cobro | Tamaño | Críticas |
|---|---|---|---|---|
| Mapstr | Mapa personal con etiquetas y notas; importa Takeout | Gratis hasta 300 sitios; Plus 8,99 $/mes o 59,90 $/año (EE. UU.) | 4,7★; 2,3K–41K valoraciones según fuente; ~2,1M instalaciones (estimación ajena) | Tope de 300, precio, cierres, importados mal ubicados |
| Corner | Listas sociales; enlaces de Instagram/TikTok/Maps → pines | Gratis | 4,4–4,5★; 0,4K–1,3K valoraciones | Un usuario sigue en Google para listas privadas y etiquetas |
| Beli | Ranking social de restaurantes | Gratis | 75M+ puntuaciones (cifra propia, 2025); 12 M$ captados | Gamificación |
| Atly (antes Steps, según su paquete Android) | Mapas temáticos; importa de Instagram, TikTok, Google | Mapas prémium ~13,99 $/mes | — | Precio, cancelaciones |
| Wanderlog | Planificador de viajes | Pro 39,99 $/año (rastreador ajeno) | 4,9★; ~30K valoraciones | Piden plan mensual |
| Google Maps | Listas, notas, guardar desde capturas; Ask Maps busca en tus listas (16-11-2026) | Gratis | — | Sin buscador dentro de cada lista, iconos iguales, orden confuso, todo junto en el mapa, tope de 500 por lista |
| Apple Maps | Biblioteca, guías, notas (iOS 26) | Gratis | Preinstalada | No se halló importación desde Google |
| Plotline, Doko, Pingo, Korka, Somedays, Maplet, ToMyself… | Enlace o captura → pin con IA | Gratis o barato (Somedays Pro 3,99 $) | Casi sin valoraciones | — |

## Qué paga la gente hoy
Nada en Google, Apple, Beli y Corner; 40–60 $/año en Wanderlog y Mapstr; ~100 $/año en Atly (según un usuario).

## El hueco
1. Reencontrar visualmente (tipo, zona, etiqueta): es la queja repetida; Google lo aborda con el chat Ask Maps y un buscador por nombre o nota.
2. Importación fiable desde Google: Mapstr la tiene, con errores de ubicación y tope de pago; no se confirmó en Corner ni Wanderlog.

## Lo que puede bloquearla
- **Guardados de Google**: sin API oficial. Takeout da `Saved Places.json` (GeoJSON, solo destacados, con coordenadas) y un CSV por lista (título, nota, URL, etiqueta, comentario) sin coordenadas ni place ID: hay que resolver cada URL. La Data Portability API tiene permisos `maps.starred_places` (restringido) y `saved.collections` (sensible): exige verificación, auditoría de seguridad anual si pasa por servidor, y está descrita para usuarios del EEE. Las listas compartidas solo se leen con scrapers no oficiales.
- **Places API (New)**: desde 1-3-2025, gratis al mes por SKU 10.000 (Essentials), 5.000 (Pro) o 1.000 (Enterprise). Por 1.000: Autocomplete 2,83 $, Details 5/17/20 $ según nivel, Text o Nearby Search Pro 32 $, fotos 7 $. Solo el place ID se guarda indefinidamente; lat/lng, 30 días (términos archivados); fotos con atribución de autor.
- **EEE**: con facturación en el EEE (proyectos desde 8-7-2025), el contenido de Places —salvo lat/lng y place ID— no puede mostrarse con ningún mapa; Google remite a Places UI Kit (sin soporte React Native hallado). Fuera del EEE, solo sobre mapa de Google.
- **Alternativas**: Apple MapKit JS/Server, 250.000 vistas y 25.000 llamadas diarias gratis. Foursquare, 10.000 llamadas Pro gratis; fotos son Premium; sin caché salvo el ID. Mapbox Search Box, 3–11,50 $/1.000 sesiones (terceros). Overpass público no sirve de backend. Overture Places, licencia permisiva, ~72M registros.
- **Rutas**: `google.com/maps/dir/?api=1&destination=…&destination_place_id=…`; `maps.apple.com/?daddr=…`.
- **Expo**: react-native-maps funciona en Expo Go (Apple Maps en iOS; Google en iOS pide clave y build propio). Recibir «compartir» desde Google Maps requiere development build (expo-share-intent). Los enlaces `maps.app.goo.gl` se resuelven siguiendo la redirección (`!3d`/`!4d`), no siempre con coordenadas.
- **Tiendas**: App Store rechaza envoltorios web (4.2) y pide autorización para contenido de terceros.

## No pude comprobar
Todo procede de extractos de búsqueda: no se pudieron abrir páginas, Reddit estaba vetado y el cupo de búsquedas se agotó. Sin datos: TheFork/Tripadvisor, Notion/Sheets, «Rumbo», normas de Google Play, cláusulas MapKit de Apple, precios en euros, tabla oficial vigente de Google, Data Portability fuera del EEE, si expo-sharing oficial ya recibe contenido compartido.

## Fuentes
https://mapstr.com/fonctionnalites/importer-des-adresses · https://apps.apple.com/us/app/id917288465 · https://apps.apple.com/us/app/id1668282277 · https://en.wikipedia.org/wiki/Beli_(app) · https://www.atly.com/faqs · https://recurdash.com/subscription-pricing/wanderlog · https://apps.apple.com/app/id6759443026 · https://www.macrumors.com/guide/ios-26-maps/ · https://blog.google/products-and-platforms/products/maps/ask-maps-holiday-travel-features-2026/ · https://support.google.com/maps/answer/7280933 · https://therectangle.substack.com/p/i-love-google-maps-lists-they-suck · https://developers.google.com/data-portability/user-guide/scopes · https://gotoapplemaps.pages.dev/blog/export-google-maps-saved-places/ · https://issuetracker.google.com/70244520 · https://apify.com/automation-lab/google-maps-shared-list-scraper · https://developers.google.com/maps/billing-and-pricing/pricing · https://developers.google.com/maps/documentation/places/web-service/policies · https://developers.google.com/maps/comms/eea/places · https://cloud.google.com/maps-platform/terms/maps-service-terms · https://developer.apple.com/maps/mapkitjs · https://foursquare.com/pricing/ · https://developer.foursquare.com/docs/usage-guidelines · https://pricingsaas.com/companies/mapbox · https://wiki.openstreetmap.org/wiki/Overpass_API · https://docs.overturemaps.org/guides/places · https://developers.google.com/maps/documentation/urls/get-started · https://docs.expo.dev/versions/latest/sdk/map-view/ · https://npmjs.com/package/expo-share-intent · https://developer.apple.com/app-store/review/guidelines/
