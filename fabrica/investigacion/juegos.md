# Estudio: qué tipos de juegos tienen sentido para esta fábrica

Informe del explorador, 2 de diciembre de 2026.

**Acceso:** solo se pudieron leer developer.apple.com y github.com; lo demás son extractos de búsqueda. El cupo de búsquedas se agotó sin verificar solitario, match-3, Apple Arcade 2025-26 ni el texto de Google. Etiquetas: [L] página leída, [E] solo extracto, [S] secundario o inferencia del explorador.

## 1. Mapa de géneros
Contexto: de ~190.000 juegos lanzados en 2025, ~2.500 superaron 500.000 descargas (https://www.pocketgamer.biz/report-only-2500-of-190000-mobile-games-released-in-2025-surpassed-500000-downloads/); el 59% del ingreso por compras en juegos viene de instalaciones pagadas (https://www.appsflyer.com/resources/reports/app-marketing-monetization-report/). [E]

- **Hyper-casual:** anuncios; «pasó su pico» (https://appdevelopermagazine.com/mobile-casual-benchmarks-report-2025/), terreno de publishers. Solos: excepción rara. [E]
- **Hybrid-casual, sort/screw/block:** anuncios + compras; Color Block Jam concentra ~75% de su subgénero (https://appmagic.rocks/blog/hybridcasual-q1-2025); 2.500+ lanzamientos en el primer semestre de 2025 (https://gamedevreports.substack.com/p/appmagic-mobile-casual-games-in-h125). Solos: no. [E]
- **Merge:** compras + anuncios recompensados; Merge-2 ~1.400 M$ en 2025, países ricos de Occidente (https://breakingthelines.com/@btl/merge-games-market-size-revenue-players-and-growth-trends-in-2025-2026); los líderes crecen con publicidad pagada y contenido continuo (https://naavik.co/digest/the-eastern-playbook-for-dominating-western-audiences/). Solos: no. [E]
- **Match-3:** compras, gigantes. Solos: no. [S]
- **Idle/incremental:** anuncios recompensados (73 vídeos por usuario, informe Appodeal) + compras. Solos: algunos (Idle Slayer). [E]
- **Palabras y puzzle diario:** anuncios o suscripción; web primero; el mejor historial de desarrolladores en solitario. [E]
- **Cartas/solitario:** anuncios; saturado. [S]
- **Arcade:** anuncios; lotería de éxitos. [E]

## 2. Éxitos y fracasos sin gastar en publicidad
- Waffle (creado por una persona): ~475.000 jugadores diarios, anuncios; sus campañas pagadas nunca movieron la cifra (https://mobilegamer.biz/daily-word-game-studio-waffle-is-the-latest-small-dev-to-find-a-big-audience). [E]
- Bracket City: licenciado por The Atlantic en 2025 (https://www.niemanlab.org/2025/06/wordle-who-the-atlantic-launches-a-suite-of-new-daily-puzzles-and-games/). [E]
- Level Devil (una persona): 35 M de descargas y 1 M de jugadores diarios sin publicidad, vía TikTok/YouTube (https://www.gamigion.com/solo-dev-game-level-devil-reaches-35m-downloads-with-no-ua/). [E]
- Balatro (una persona + editor, de pago): ~21,3 M$ en móvil, estimación AppMagic; pero lo gratuito es el 96% de las descargas (https://www.pockettactics.com/premium-mobile-games-increase). [E]
- Tiny Terraces (idle, una persona): 26.000 $ el primer mes, móvil solo 16,8% (https://www.gamepressure.com/newsroom/how-much-can-you-earn-as-an-indie-dev-tiny-terraces-creator-share/zb889b). [E]
- Lo típico: 700 descargas en 4 meses (https://dev.to/iamvaar/here-is-how-i-scaled-my-flutter-game-to-700-downloads-in-4-months-purely-with-organic-marketing-pjo); app de suscripción mediana ~72 $/mes al año (RevenueCat, vía https://getgrumpi.com/blog/how-much-do-indie-apps-make). [S]
- Apple Arcade: informes de 2024 de pagos a la baja y pocos contratos (https://www.macrumors.com/2024/02/26/developers-describe-apple-arcade-smell-of-death). No es vía de entrada. [E]

## 3. Dinero por jugador
- eCPM Alemania 2023: recompensado 9,03 $ iOS / 6,46 $ Android; intersticial 7,83 $ / 4,97 $ (https://statista.com/statistics/1400835/ecpm-ad-type-ios-android-germany). Europa, intersticial 2025: 8,80 $ / 5,10 $ (https://business.mistplay.com/resources/mobile-ads-ecpm). Sin dato de España. [E]
- Ingreso por jugador activo y día con anuncios, estudio pequeño: 0,02–0,05 $ (blogs de proveedores: https://igvend.com/en/blog/mobile-game-monetization-how-mobile-games-make-money). [E]
- Compras: paga menos del 5% (AppsFlyer, datos 2023: https://www.appsflyer.com/resources/reports/gaming-app-marketing-2024-report/). [E]
- 500 €/mes ≈ 19 $/día: **unos 400–1.000 jugadores diarios de Europa occidental** (2 intersticiales + 1,5 recompensados al día ≈ 0,025 $ por jugador → ~750). Con público global barato, varios miles. Cálculo del explorador. [S]

## 4. Técnica
- **Skia:** v3 con Graphite (Metal/Vulkan), iOS/Android/Web (https://github.com/Shopify/react-native-skia); incidencia abierta de bajo rendimiento en Android baratos. Vale para puzzles, cartas, idle, arcade ligero. [L]
- **react-native-game-engine:** los juegos de muchísimos objetos «will struggle» (https://github.com/bberak/react-native-game-engine). [L]
- **expo-gl/three (3D en tiempo real):** sus mantenedores hablan de «SIGNIFICANT performance issues» y «DO NOT USE YET» (https://github.com/pmndrs/native). **Evitar 3D en tiempo real.** [L]
- **Phaser en WebView:** funciona; Android ~5–10× más lento que escritorio, estimación de un autor (https://dev.to/grzott/the-react-native-game-engine-gap-in-2026-rnge-skia-phaser-in-webview-expo-gl-55hp). [E]
- **Apple y web:** la 4.2 exige ir «beyond a repackaged website»; no hay prohibición de web empaquetada (https://developer.apple.com/app-store/review/guidelines/). [L]
- **Piden motor de juegos:** física, 3D, cientos de sprites. Existe react-native-godot (https://github.com/borndotcom/react-native-godot). [L]

## 5. Arte
Bastan vector y tipografía: puzzle diario, puzzle abstracto de color/geometría, incremental numérico, una baraja, arcade minimalista. Exigen decenas o cientos de ilustraciones: merge (cadenas de objetos más contenido continuo), match-3 con decoración, idle tycoon temático. [S]

## 6. Riesgo de tienda
- Apple 4.3(b): «indistinguishable from what's already widely available». Casos de 2026: nonograma con 1.100 puzzles propios rechazado dos veces (https://developer.apple.com/forums/thread/835904); juego de palabras en React+Capacitor, rechazo repetido (https://developer.apple.com/forums/thread/850422). [L]
- Máximo riesgo: solitario, sudoku, nonograma, clones de Wordle, sort/screw. [S]
- Google, «contenido repetitivo»: varias apps con funcionalidad y experiencia muy similares (https://support.google.com/googleplay/android-developer/answer/9899034) [E]. Una fábrica de variaciones choca con ambas; la 4.3(a) pide una sola app con variaciones. [L]

## Ranking (juicio del explorador)
1. **Puzzle diario original y compartible (web + app).** Tipografía y color son el producto; mejor historial de solitarios. Riesgo: depende de un éxito; 4.3 si parece Wordle.
2. **Puzzle abstracto minimalista, de pago o con desbloqueo único.** El gusto es el diferencial y Skia sobra. Riesgo: que nadie lo encuentre.
3. **Colección de minijuegos diarios en una sola app, con suscripción.** Acumula la producción y esquiva la 4.3. Riesgo: retención; ingresos medianos bajísimos.
4. **Incremental tipográfico.** Los anuncios recompensados encajan y el arte es la interfaz. Riesgo: diseñar profundidad y equilibrio.
5. **Cartas con reglas propias.** Una baraja es todo el arte. Riesgo: el solitario clásico está saturado.
6. **Arcade de una mecánica.** Viralidad en vídeo corto. Riesgo: lotería; rendimiento.
7. **Idle-merge: último.** Compite en volumen de contenido y en publicidad pagada, justo lo que falta; «mucho mejor arte» agrava el cuello de botella. Solo se ve viable como merge abstracto (formas y colores), que en realidad es el tipo 2.
