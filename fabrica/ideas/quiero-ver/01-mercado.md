# Mercado: Quiero ver

Ficha del Explorador de mercado, 2 de diciembre de 2026.
Leyenda: [L] página leída (solo se pudo abrir GitHub); [E] extracto de búsqueda de la fuente; [T] lo cuenta un tercero.

## En una frase
Cada tipo tiene un líder asentado y ya hay galerías «todo en uno» pequeñas; ninguna de las halladas anuncia unir catálogo (pelis, libros) y «compartir» (YouTube, enlaces).

## Quién lo hace ya
| App | Qué hace | Cobra | Tamaño | Críticas |
|---|---|---|---|---|
| Letterboxd | Diario y lista de cine | Pro 18,99 $/año, Patron 48,99 $ [E] | 30,7 M miembros [T] | No se encontraron |
| JustWatch | Dónde ver + lista | Pro 3,99 $/mes [E] | ~50 M usuarios [T] | Resultados patrocinados [T] |
| TV Time | Seguir series | Gratis | Cerró el 15-7-2026 [T] | Alegó poca demanda de pago [T] |
| Trakt, Callsheet | Seguimiento; reparto | VIP 60 $/año [T]; 9 $/año [E] | — | Trakt dobló el precio y limitó el plan gratis [T] |
| Goodreads, StoryGraph, Fable | Libros | Gratis; StoryGraph Plus 4,99 $/mes [E] | >150 M miembros; 5 M altas [T] | Interfaz de 2013; Fable retiró su IA por resúmenes ofensivos [T] |
| Sofa | Listas de pelis, series, libros, juegos, pódcast | 3,99 $/mes, 29,99 $/año, 179,99 $ vitalicio [E] | App del Día [E] | No se encontraron |
| Listy, Sequel | Listas multimedia; Listy admite enlaces | 29,99 €/año; 2,99–19,99 $, vitalicio 99,99 $ [E] | — | Catálogos incompletos [E] |
| Play | Guarda vídeos de YouTube vía «compartir» | Premium 2,99–19,99 $; vitalicio 99,99 $ [E] | — | Cobra de nuevo por novedades [E] |
| Instapaper, Raindrop, Matter, Readwise, mymind | Guardar enlaces | 28–120 $/año [T] | Pocket cerró el 8-7-2025 [T] | — |
| YouTube | «Ver más tarde» y listas, gratis | — | — | Tope de 5.000, vídeos que desaparecen [T] |

## Qué paga la gente hoy
Cine/series: 9–60 $/año. Libros: ~50 $/año. Listas multimedia: ~30 $/año o 100–180 $ vitalicio. Enlaces: 28–120 $/año. En contra: TV Time cerró alegando poca demanda de pago; la subida de Trakt provocó rechazo [T].

## El hueco
1. «Ver más tarde» solo cubre YouTube y su API no expone la lista [E]: toca capturar vía «compartir». Play ya lo hace, solo vídeo.
2. Sofa, Listy y Sequel parten del catálogo; sus fichas no mencionan YouTube [E] (sin probar las apps).
3. Usuarios huérfanos: Pocket y TV Time. Apple Podcasts: quejas de colas que se vacían [T].

## Lo que puede bloquearla
- **TMDb**: gratis solo para uso no comercial, con logo y aviso en «Créditos». Si el fin principal es generar ingresos, exige acuerdo escrito, pedido por correo a ventas [E]; terceros citan 149 $/mes [T]. «Dónde ver» obliga a atribuir a JustWatch, cuya API es solo para socios con contrato [E]. OMDb: pósteres solo para mecenas [E].
- **Carátulas**: son de estudios y editoriales. Google Play cita portadas de discos, juegos y libros como infracción y puede pedir prueba de derechos [E]; hay rechazos de Apple a apps con TMDb [E]. Apple 5.2.2 exige que las condiciones del servicio lo permitan [T].
- **Libros**: Google Books prohíbe cobrar por la app sin acuerdo aparte [E]. Open Library desaconseja usarla como backend comercial de alto tráfico; portadas por ISBN: 100 peticiones/5 min por IP [E]. ISBNdb: 14,99–299,99 $/mes [T]. Goodreads no da claves desde 2020 [E].
- **YouTube**: 10.000 unidades/día; más exige auditoría; los datos se refrescan o borran a los 30 días [E]. oEmbed da título y miniatura sin clave [T].
- **Pódcast**: Podcast Index, gratis «para cualquier uso» [T]. Búsqueda de iTunes: ~20 llamadas/min; carátulas solo para promocionar la tienda [E].
- **Extensión de compartir**: no funciona en Expo Go; exige build de desarrollo. expo-share-intent (SDK 58, abre la app principal) y expo-share-extension (vista propia, README hasta SDK 54) [L]. Expo avisa: abrir la app desde la extensión no está soportado oficialmente por Apple [E].
- **Libro por foto**: código de barras ISBN con expo-camera, lo simple [T]; una captura o portada no lo trae. Leer texto en el dispositivo (ML Kit, Vision) exige build de desarrollo [E]. Hay apps que reconocen portadas con IA y piden corregir [E].

## No pude comprobar
- Dominios bloqueados: themoviedb.org, apps.apple.com, letterboxd.com, docs.expo.dev; cupo de búsquedas agotado.
- Texto vigente de las directrices 4.2 y 5.2.2 de Apple.
- Precio real de TMDb; condiciones comerciales de Trakt, OMDb y Podcast Index; cuota de Google Books; monetización en YouTube.
- Valoraciones de Sofa, Listy, Sequel y Play; precio de Serializd.

## Fuentes
github.com/achorein/expo-share-intent · github.com/MaxAst/expo-share-extension · docs.expo.dev/versions/v57.0.0/sdk/sharing · developer.themoviedb.org/docs/faq · themoviedb.org/api-terms-of-use · developer.themoviedb.org/reference/tv-season-watch-providers · api.market/blog/sleeyax/entertainment/best-movie-apis · apis.justwatch.com/docs/api · omdbapi.com · developers.google.com/books/terms · openlibrary.org/developers/api · openlibrary.org/dev/docs/api/covers · bookscouter.com/blog/book-databases · goodreads.com/topic/show/21788520-api-deprecation · developers.google.com/youtube/terms/developer-policies-guide · developers.google.com/youtube/v3/docs/playlists/list · performance-partners.apple.com/search-api · support.google.com/googleplay/android-developer/answer/9888072 · developer.apple.com/forums/thread/649351 · techcrunch.com/2026/07/02/popular-tv-tracking-app-tv-time-is-shutting-down-as-company-focuses-on-ai · techcrunch.com/2025/05/22/mozilla-is-shutting-down-read-it-later-app-pocket · apps.apple.com/us/app/1276554886 · apps.apple.com/app/id1496035097 · apps.apple.com/app/1630746993 · apps.apple.com/app/id1596506190 · apps.apple.com/app/id1054271011 · en.wikipedia.org/wiki/Letterboxd · en.wikipedia.org/wiki/The_StoryGraph · support.justwatch.com/article/what-is-just-watch-pro · alternativeto.net/news/2025/2/trakt-tv-has-set-stricter-limits-for-free-users-and-raised-vip-subscription-prices-by-100- · contextbolt.com/blog/bookmark-manager-pricing · piunikaweb.com/blog/some-youtube-users-unable-to-remove-videos-from-watch-later · discussions.apple.com/thread/253194359
