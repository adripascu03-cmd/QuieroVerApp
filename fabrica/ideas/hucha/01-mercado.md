# Mercado: Hucha como app para más gente

Ficha del Explorador de mercado, 2 de diciembre de 2026.
Marcas: [L] página leída · [E] extracto de búsqueda · [T] lo cuenta un tercero.

## En una frase
Mercado lleno: los grandes conectan el banco, abundan apps pequeñas «sin banco» con atajo de Apple Pay, varios ya dibujan el flujo (Sankey) y FinanceKit de Apple no llega a la UE.

## Quién lo hace ya
| App | Qué hace | Cobro | Tamaño | Críticas |
|---|---|---|---|---|
| Fintonic (ES) [E/T] | Agrega bancos | Gratis; comisiones de entidades | Trustpilot 3,8 (319 opiniones/año) | Sincronización rota con Santander/BBVA; ofertas de préstamos |
| Finanzguru (DE) [T] | Multibanca, contratos | 2,99 €/mes o 0,99 €/semana, según fuente | >4 M usuarios declarados; ~114.000 valoraciones iOS | Funciones clave de pago; historial gratis de 3 meses |
| Bankin' (FR) [T] | Agrega bancos | ~99,99 €/año | 5–11 M usuarios, según fuente | — |
| Emma (UK/UE) [E] | Agrega bancos | 4,99–14,99 £/mes; prueba 7 días | «3 M descargas» [T] | Reembolsos; cuentas que no enlazan |
| Monarch · Copilot · YNAB (EE. UU.) [T] | Presupuesto con banco | 99,99 · 109 · 109 $/año | — | — |
| MoneyMoney (DE, Mac) [E] | Banca en local | Pago único 79,99 € (antes 39,99) | — | Soporte lento |
| Wallet (BudgetBakers) [E/T] | Manual, banco y atajo de Apple Pay «sin conectar el banco» | ~5,99 $/mes; vitalicio 20–50 $ | ~387.000 valoraciones en Google Play | Precio; saldos mal calculados |
| Finny, WalletPal, Spendy, PayShare, MoneyLog [E] | Apuntan Apple Pay con el disparador «Transacción» de Atajos | Finny 1,99 $/mes o 17,99 $/año; Spendy solo en Pro; resto gratis con compras | Sin recuentos visibles | El atajo falla a veces (lo admite PayShare) |

## Qué paga la gente hoy
- Con banco: gratis o 3–15 €/mes en Europa; 100–110 $/año en EE. UU. Sin banco: ~2 $/mes o 18 $/año (Finny, Spendee Plus). Pago único: 20–50 $ (Wallet), 79,99 € (MoneyMoney) [T].
- RevenueCat 2026 (todas las categorías): prueba→pago de 22,2 % a 43,5 % según categoría; a día 35, 10,7 % con muro de pago duro y 2,1 % en freemium [E]. Falta la cifra de Finanzas.
- Un tercero atribuye a Adapty 2026 para «Finance & Budgeting»: 56 % prueba→pago; medianas 8,99 $/mes y 59,99 $/año [T, sin contrastar].
- Apple retiene el 15 % por debajo de 1 M $ anuales [L].

## El hueco
1. Apuntar sin claves del banco y que no falle: el disparador de Apple Pay da tiempos de espera desde iOS 18 (hilo con ~11 afectados, sin respuesta de Apple) [L].
2. El dibujo del flujo no es nuevo: Monarch, PocketSmith, Finary (FR), Actual, Pockity y ClearCash tienen Sankey [E].

Contraseñal: la demanda «sin banco» solo se vio en textos de vendedores; Finanztest 11/2023 puntuó mejor las apps con cuenta enlazada [E].

## Lo que puede bloquearla
- **FinanceKit** [L]: solo EE. UU. (Apple Card, Apple Cash, Savings) y Reino Unido (open banking, iOS 18.4, 13 entidades nombradas). Exige distribuir allí, categoría Finanzas, permiso por app y cuenta de organización. Nada para la UE.
- **Atajos** [L]: el disparador de notificaciones de iOS 27 captó 7 de 10 avisos en una prueba y 0 de 20 bancarios en otra.
- **App Review** [L]: 3.2.1(viii) pide que las apps de «money management» las presente la entidad financiera; 5.1.1(ix), que las de campos regulados o con datos sensibles las presente una entidad legal, «no un desarrollador individual». Un visor financiero de un particular fue rechazado así tras un año publicado.
- **DSA** [L]: quien cobra es «comerciante»: dirección o apartado postal, teléfono y correo públicos en la ficha de la UE.
- **Sincronización** [L]: la base privada de CloudKit solo la ve el usuario y cuenta contra su iCloud; exige app nativa.
- **RGPD** [E]: con servidor propio aplica entero; los datos financieros no son categoría especial, pero «situación financiera» es criterio de la lista de la AEPD (dos criterios obligan a evaluación de impacto).

## No pude comprobar
- Fichas de las tiendas, Outbank e Italia: solo se pudo abrir developer.apple.com y se agotó el cupo de búsquedas.
- Si importar CSV o leer notificaciones exige licencia: PSD2 regula un «servicio en línea» sobre cuentas en otro proveedor [E]; no se halló pronunciamiento sobre archivos que sube el usuario.
- Si Copilot, Finanzguru, Emma o Spendee tienen Sankey; coste de CloudKit (solo foros).
- Si Apple aplica de hecho 3.2.1/5.1.1 a apps de gastos de particulares sin banco.

## Fuentes
[L] developer.apple.com: /financekit/ · /documentation/financekit · /app-store/review/guidelines/ · /forums/thread/765516 · /forums/thread/852334 · /forums/thread/740042 · /help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/ · /documentation/cloudkit/ckcontainer/privateclouddatabase · /app-store/small-business-program/
[E/T] revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026 · rocketshiphq.com/subscription-app-conversion-rate-price-increase/ · giromatch.com/erfahrungen/finanzguru · elgrupoinformatico.com/apps/fintonic-no-funciona-banco-santander-bbva/ · help.emma-app.com/en/article/how-much-does-emma-pro-cost-1ywhulq · stablecoininsider.org/ynab-vs-monarch-vs-copilot/ · ifun.de/moneymoney-verdoppelt-preis-support-weiter-unter-druck-287998/ · support.budgetbakers.com/hc/en-us/articles/26593713953554 · apps.apple.com/app/id6736472735 · monarch.com/blog/visualize-your-cash-flow-like-never-before · test.de/presse/pressemitteilungen/Haushaltsbuch-per-App-Budgetplaner-mit-Kontoverknuepfung-besser-6053771-0/ · aepd.es/documento/listas-dpia-es-35-4.pdf · eba.europa.eu/single-rule-book-qa/qna/view/publicId/2018_4098
