// Categorías de partida y diccionario de comercios habituales en España.
// Los identificadores son fijos para que dos dispositivos que arrancan por separado
// no dupliquen categorías al sincronizar.
import type { Category, Kind } from './types.ts';

type Child = [id: string, name: string, icon: string];
type Group = { id: string; name: string; kind: Kind; color: number; icon: string; children: Child[] };

const GROUPS: Group[] = [
  {
    id: 'g-comida', name: 'Comida', kind: 'expense', color: 1, icon: 'Utensils',
    children: [
      ['c-super', 'Supermercado', 'ShoppingCart'],
      ['c-restaurantes', 'Restaurantes', 'Utensils'],
      ['c-cafes', 'Cafés y bares', 'Coffee'],
      ['c-domicilio', 'Comida a domicilio', 'Bike'],
    ],
  },
  {
    id: 'g-transporte', name: 'Vehículo y transporte', kind: 'expense', color: 2, icon: 'Car',
    children: [
      ['c-gasolina', 'Gasolina', 'Fuel'],
      ['c-parking', 'Parking y peajes', 'SquareParking'],
      ['c-publico', 'Transporte público', 'TrainFront'],
      ['c-taxi', 'Taxi y VTC', 'CarTaxiFront'],
      ['c-taller', 'Taller y seguro', 'Wrench'],
    ],
  },
  {
    id: 'g-hogar', name: 'Hogar', kind: 'expense', color: 3, icon: 'House',
    children: [
      ['c-alquiler', 'Alquiler', 'House'],
      ['c-suministros', 'Luz, agua y gas', 'Zap'],
      ['c-telefonia', 'Internet y móvil', 'Wifi'],
      ['c-casa', 'Casa y muebles', 'Sofa'],
    ],
  },
  {
    id: 'g-ropa', name: 'Ropa y compras', kind: 'expense', color: 4, icon: 'Shirt',
    children: [
      ['c-ropa', 'Ropa y calzado', 'Shirt'],
      ['c-tecnologia', 'Tecnología', 'Smartphone'],
      ['c-compras', 'Otras compras', 'ShoppingBag'],
    ],
  },
  {
    id: 'g-ocio', name: 'Ocio', kind: 'expense', color: 5, icon: 'PartyPopper',
    children: [
      ['c-salidas', 'Salidas y entradas', 'Ticket'],
      ['c-deporte', 'Deporte', 'Dumbbell'],
      ['c-cultura', 'Cultura y juegos', 'Gamepad2'],
    ],
  },
  {
    id: 'g-salud', name: 'Salud y cuidado', kind: 'expense', color: 6, icon: 'HeartPulse',
    children: [
      ['c-farmacia', 'Farmacia', 'Pill'],
      ['c-medico', 'Médico', 'Stethoscope'],
      ['c-cuidado', 'Cuidado personal', 'Scissors'],
    ],
  },
  {
    id: 'g-suscripciones', name: 'Suscripciones', kind: 'expense', color: 7, icon: 'Repeat',
    children: [
      ['c-streaming', 'Vídeo y música', 'Tv'],
      ['c-apps', 'Apps y servicios', 'Package'],
    ],
  },
  {
    id: 'g-viajes', name: 'Viajes', kind: 'expense', color: 8, icon: 'Plane',
    children: [
      ['c-vuelos', 'Vuelos y trenes', 'Plane'],
      ['c-alojamiento', 'Alojamiento', 'BedDouble'],
    ],
  },
  {
    id: 'g-otros', name: 'Otros gastos', kind: 'expense', color: 0, icon: 'Ellipsis',
    children: [
      ['c-regalos', 'Regalos', 'Gift'],
      ['c-efectivo', 'Efectivo', 'Banknote'],
      ['c-comisiones', 'Comisiones e impuestos', 'Landmark'],
    ],
  },
  {
    id: 'g-ingresos', name: 'Ingresos', kind: 'income', color: 0, icon: 'Wallet',
    children: [
      ['c-nomina', 'Nómina', 'Briefcase'],
      ['c-intereses', 'Intereses y dividendos', 'Percent'],
      ['c-bizum', 'Bizum y devoluciones', 'Undo2'],
      ['c-otros-ingresos', 'Otros ingresos', 'HandCoins'],
    ],
  },
  {
    id: 'g-inversion', name: 'Inversión y ahorro', kind: 'neutral', color: 0, icon: 'TrendingUp',
    children: [],
  },
  {
    id: 'g-traspasos', name: 'Traspasos', kind: 'neutral', color: 0, icon: 'ArrowLeftRight',
    children: [],
  },
];

export const INVESTMENT_GROUP_ID = 'g-inversion';

/** Sube cuando cambia el diccionario: la app vuelve a clasificar lo que no has tocado tú. */
export const DICTIONARY_VERSION = 2;

export function defaultCategories(now = 0): Category[] {
  const out: Category[] = [];
  GROUPS.forEach((g, gi) => {
    out.push({
      id: g.id, name: g.name, kind: g.kind, parentId: null, color: g.color,
      icon: g.icon, budget: null, order: gi, updatedAt: now,
    });
    g.children.forEach(([id, name, icon], ci) => {
      out.push({
        id, name, kind: g.kind, parentId: g.id, color: g.color,
        icon, budget: null, order: ci, updatedAt: now,
      });
    });
  });
  return out;
}

/**
 * Diccionario de comercios → categoría. Se compara por palabras completas,
 * sin acentos ni mayúsculas; si varias coinciden gana la más larga.
 * Las reglas que crea la persona en la app siempre van por delante de estas.
 */
export const BUILTIN_RULES: Record<string, string[]> = {
  'c-super': [
    'mercadona', 'carrefour', 'lidl', 'aldi', 'dia', 'alcampo', 'eroski', 'consum', 'bonpreu',
    'bon preu', 'esclat', 'caprabo', 'condis', 'ahorramas', 'hipercor', 'supercor', 'spar', 'bm',
    'bm supermercados', 'gadis', 'froiz', 'masymas', 'coviran', 'pam', 'supersol', 'hiperdino',
    'la sirena', 'supermercado', 'supermercados', 'supermercat', 'hipermercado', 'fruteria',
    'carniceria', 'pescaderia', 'panaderia', 'forn', 'ametller', 'veritas', 'sorli', 'lupa',
    'alimerka', 'family cash', 'costco', 'makro', 'mercat', 'mercado',
    // Italia
    'conad', 'coop', 'esselunga', 'eurospin', 'despar', 'eurospar', 'interspar', 'famila', 'tigros',
    'cadoro', 'iper', 'ipercoop', 'penny', 'penny market', 'crai', 'bennet', 'unes', 'il gigante', 'prix',
    'md', 'in s mercato', 'supermercato', 'supermercati', 'alimentari', 'panificio', 'macelleria',
    'ortofrutta', 'salumeria',
  ],
  'c-restaurantes': [
    'restaurante', 'restaurant', 'rest', 'mcdonalds', 'mcdonald s', 'mcdonald', 'burger king',
    'kfc', 'telepizza', 'dominos', 'domino s pizza', 'five guys', 'vips', 'goiko', 'taco bell',
    'subway', 'foster s hollywood', 'fosters hollywood', '100 montaditos', 'la tagliatella',
    'pizzeria', 'pizza', 'sushi', 'kebab', 'asador', 'meson', 'braseria', 'tapas', 'taberna',
    'trattoria', 'ramen', 'poke', 'hamburgueseria', 'burger', 'marisqueria', 'arroceria',
    'bodega', 'tagliatella', 'popeyes', 'tgb', 'udon', 'wok', 'ginos', 'la sureña', 'lizarran',
    'pans and company', 'rodilla', 'honest greens', 'grosso napoletano', 'carl s jr', 'cantina',
    'comedor', 'chiringuito', 'grill', 'bistro', 'osteria',
    'ristorante', 'bacaro', 'paninoteca', 'rosticceria', 'piadineria', 'tavola calda', 'hostaria', 'locanda',
  ],
  'c-cafes': [
    'starbucks', 'cafe', 'cafeteria', 'coffee', 'bar', 'cerveceria', 'pub', 'granier', 'tim hortons',
    'dunkin', 'churreria', 'heladeria', 'gelateria', 'pasteleria', 'vermuteria', 'coctel',
    'llaollao', 'santagloria', '365 obrador', 'vivari', 'faborit', 'syra coffee',
    'caffe', 'caffetteria', 'pasticceria', 'enoteca', 'birreria', 'gelato',
  ],
  'c-domicilio': ['glovo', 'just eat', 'justeat', 'uber eats', 'ubereats', 'deliveroo'],
  'c-gasolina': [
    'repsol', 'cepsa', 'moeve', 'bp', 'shell', 'galp', 'petronor', 'ballenoil', 'plenoil',
    'petroprix', 'gasolinera', 'e s', 'estacion de servicio', 'estacion servicio', 'gasexpress',
    'bonarea energia', 'esclatoil', 'petrocat', 'meroil', 'avia', 'q8', 'carburantes',
    'gasolineras', 'tesla supercharger', 'electrolinera', 'iberdrola recarga', 'wenea', 'zunder',
    'distributore', 'carburanti', 'benzina', 'eni', 'eni station', 'agip', 'tamoil', 'esso', 'ip',
    'galoil', 'stazione di servizio',
  ],
  'c-parking': [
    'parking', 'aparcamiento', 'aparcament', 'saba', 'indigo', 'empark', 'telpark', 'easypark',
    'elparking', 'autopista', 'autopistas', 'peaje', 'abertis', 'zona azul', 'ora', 'bip drive',
    'via t', 'parkia', 'interparking', 'parclick', 'apparkb', 'smou',
    'autostrade', 'autostrada', 'telepass', 'pedaggio', 'parcheggio', 'parcheggi', 'cav', 'cava4',
  ],
  'c-publico': [
    'metro', 'tmb', 'emt', 'bus', 'autobus', 'autobuses', 'alsa', 'avanza', 'cercanias',
    'renfe cercanias', 'rodalies', 'tram', 'tranvia', 'fgc', 'bicing', 'bicimad', 'tussam', 'crtm',
    'metrovalencia', 'euskotren', 'bizkaibus', 'metro bilbao', 'metro de madrid',
    'tarjeta transporte', 'abono transporte', 'abono transportes', 'abono joven', 't mobilitat',
    'trenitalia', 'trenord', 'actv', 'atv', 'busitalia', 'atac', 'gtt', 'tper', 'biglietteria', 'monbus', 'sagales', 'moventis', 'lime', 'dott', 'voi',
  ],
  'c-taxi': ['uber', 'cabify', 'bolt', 'freenow', 'free now', 'taxi', 'taxis', 'pidetaxi'],
  'c-taller': [
    'taller', 'talleres', 'itv', 'norauto', 'midas', 'feu vert', 'aurgi', 'mapfre', 'mutua madrilena',
    'linea directa', 'seguro', 'seguros', 'neumaticos', 'autolavado', 'lavadero', 'elefante azul',
    'allianz', 'axa', 'verti', 'pelayo', 'dgt', 'trafico', 'recambios', 'motos',
  ],
  'c-alquiler': ['alquiler', 'lloguer', 'idealista', 'comunidad de propietarios', 'hipoteca'],
  'c-suministros': [
    'iberdrola', 'endesa', 'naturgy', 'holaluz', 'octopus energy', 'totalenergies', 'repsol luz',
    'aguas', 'aigues', 'canal de isabel ii', 'agbar', 'emasesa', 'emasa', 'emivasa', 'gas natural',
    'factorenergia', 'lucera', 'podo', 'plenitude', 'curenergia',
  ],
  'c-telefonia': [
    'movistar', 'vodafone', 'orange', 'yoigo', 'masmovil', 'digi', 'pepephone', 'o2', 'lowi',
    'simyo', 'jazztel', 'finetwork', 'telefonica', 'euskaltel', 'r cable', 'adamo',
    'very mobile', 'iliad', 'tim', 'windtre', 'wind', 'fastweb', 'ho mobile', 'kena', 'postemobile',
    'ricarica', 'ricarica automatica',
  ],
  'c-casa': [
    'ikea', 'leroy merlin', 'bricomart', 'obramat', 'brico depot', 'bricodepot', 'bauhaus',
    'zara home', 'maisons du monde', 'jysk', 'ferreteria', 'conforama', 'la mallorquina',
    'bricolaje', 'casa viva', 'muy mucho', 'sklum', 'kave home', 'tintoreria', 'lavanderia',
  ],
  'c-ropa': [
    'zara', 'pull and bear', 'pullandbear', 'bershka', 'stradivarius', 'massimo dutti', 'oysho',
    'lefties', 'h and m', 'hm', 'mango', 'primark', 'uniqlo', 'c and a', 'springfield', 'cortefiel',
    'jack and jones', 'levis', 'levi s', 'nike', 'adidas', 'foot locker', 'zalando', 'shein',
    'vinted', 'asos', 'sprinter', 'jd sports', 'scalpers', 'bimba y lola', 'tezenis', 'calzedonia',
    'intimissimi', 'women secret', 'pepe jeans', 'tommy hilfiger', 'calvin klein', 'new balance',
    'puma', 'vans', 'converse', 'skechers', 'zapateria', 'calzados', 'kiabi', 'sfera', 'parfois',
    'el ganso', 'silbon', 'alvaro moreno', 'inside', 'snipes', 'courir', 'deichmann', 'marypaz',
  ],
  'c-tecnologia': [
    'apple store', 'mediamarkt', 'media markt', 'pccomponentes', 'pc componentes', 'xiaomi',
    'samsung', 'coolmod', 'worten', 'k tuin', 'ktuin', 'phone house', 'back market', 'backmarket',
  ],
  'c-compras': [
    'amazon', 'amzn', 'amzn mktp', 'aliexpress', 'el corte ingles', 'temu', 'flying tiger', 'tiger',
    'action', 'normal', 'miravia', 'wallapop', 'ebay', 'etsy', 'ale hop', 'estanco', 'kiosko',
    'papeleria', 'bazar', 'floristeria', 'correos', 'seur', 'mrw', 'lego',
  ],
  'c-salidas': [
    'cine', 'cines', 'cinesa', 'yelmo', 'kinepolis', 'ocine', 'discoteca', 'ticketmaster',
    'entradas', 'dice', 'fever', 'eventbrite', 'ticketea', 'teatro', 'teatre', 'concierto',
    'festival', 'bolera', 'karting', 'escape room', 'parque de atracciones', 'port aventura', 'vivaticket', 'ticketone', 'cinema',
    'portaventura', 'museo', 'museu', 'zoo', 'aquarium',
  ],
  'c-deporte': [
    'gimnasio', 'gym', 'basic fit', 'basicfit', 'mcfit', 'vivagym', 'anytime fitness', 'dir',
    'metropolitan', 'padel', 'playtomic', 'decathlon', 'crossfit', 'piscina', 'polideportivo',
    'forus', 'synergym', 'altafit', 'go fit', 'gofit', 'duet', 'fitness', 'strava', 'federacion', 'palestra',
  ],
  'c-cultura': [
    'steam', 'steamgames', 'playstation', 'nintendo', 'xbox', 'fnac', 'casa del libro', 'libreria',
    'llibreria', 'kindle', 'game', 'epic games', 'riot games', 'blizzard', 'abacus', 'comic',
  ],
  'c-farmacia': ['farmacia', 'parafarmacia', 'pharmacy', 'farmacias', 'promofarma', 'dosfarma', 'farmacie', 'erboristeria'],
  'c-medico': [
    'clinica', 'dentista', 'dental', 'hospital', 'sanitas', 'adeslas', 'optica', 'fisio',
    'fisioterapia', 'psicologo', 'psicologia', 'medico', 'centro medico', 'quironsalud', 'asisa',
    'dkv', 'podologo', 'vitaldent', 'general optica', 'multiopticas', 'alain afflelou', 'veterinario',
    'veterinaria', 'kivet', 'tiendanimal', 'kiwoko',
  ],
  'c-cuidado': [
    'peluqueria', 'barberia', 'barber', 'barbershop', 'primor', 'druni', 'sephora', 'douglas',
    'estetica', 'perfumeria', 'rituals', 'kiko', 'mac cosmetics', 'the body shop', 'salon',
    'manicura', 'spa', 'masaje', 'lush', 'bodybell', 'clarel',
    'parrucchiere', 'parrucchieri', 'barbiere', 'estetista', 'profumeria',
  ],
  'c-streaming': [
    'netflix', 'spotify', 'hbo', 'hbo max', 'max', 'disney', 'disney plus', 'prime video',
    'youtube', 'youtube premium', 'dazn', 'movistar plus', 'filmin', 'crunchyroll', 'twitch',
    'apple tv', 'apple music', 'skyshowtime', 'audible', 'tidal', 'deezer', 'atresplayer',
  ],
  'c-apps': [
    'apple com bill', 'apple services', 'itunes', 'icloud', 'google one', 'google storage',
    'google play', 'google', 'chatgpt', 'openai', 'claude', 'anthropic', 'notion', 'adobe',
    'microsoft', 'microsoft 365', 'dropbox', 'patreon', 'duolingo', 'amazon prime', 'github',
    'canva', 'figma', '1password', 'nordvpn', 'expressvpn', 'linkedin', 'tinder', 'bumble',
    'playstation plus', 'nintendo online', 'xbox game pass', 'midjourney', 'cursor', 'perplexity',
  ],
  'c-vuelos': [
    'ryanair', 'vueling', 'iberia', 'easyjet', 'air europa', 'volotea', 'wizz air', 'wizzair',
    'renfe', 'renfe viajeros', 'iryo', 'ouigo', 'trainline', 'blablacar', 'flixbus', 'omio', 'italo', 'frecciarossa',
    'lufthansa', 'klm', 'air france', 'tap', 'transavia', 'binter', 'aena', 'balearia',
    'trasmediterranea', 'skyscanner', 'edreams', 'kiwi com', 'europcar', 'hertz', 'sixt', 'avis',
    'goldcar', 'enterprise rent', 'centauro', 'record go',
  ],
  'c-alojamiento': [
    'booking', 'booking com', 'airbnb', 'hotel', 'hotels', 'hostel', 'hostal', 'hoteles',
    'expedia', 'nh hotel', 'nh hoteles', 'melia', 'barcelo', 'ibis', 'camping', 'apartamentos',
    'pension', 'parador', 'paradores', 'vrbo', 'hostelworld', 'b and b hotels', 'riu', 'iberostar',
  ],
  'c-regalos': ['regalo', 'regalos', 'donacion', 'donativo', 'ong', 'cruz roja', 'unicef', 'gofundme'],
  'c-efectivo': ['cajero', 'retirada', 'retirada de efectivo', 'reintegro', 'cash withdrawal', 'withdrawal', 'atm'],
  'c-comisiones': [
    'comision', 'comisiones', 'hacienda', 'agencia tributaria', 'aeat', 'impuesto', 'impuestos',
    'tasa', 'tasas', 'multa', 'ayuntamiento', 'ajuntament', 'seguridad social', 'tgss', 'ibi',
    'notaria', 'gestoria',
  ],
  'c-nomina': ['nomina', 'salario', 'sueldo', 'payroll', 'gehalt', 'salary', 'stipendio', 'deel', 'lets deel', 'let s deel', 'payoneer'],
  'c-intereses': [
    'interes', 'intereses', 'interest', 'interest payment', 'pago de intereses', 'zinsen',
    'dividendo', 'dividendos', 'dividend', 'dividende',
  ],
  'c-bizum': ['bizum', 'devolucion', 'reembolso', 'refund', 'abono'],
  'g-inversion': [
    'plan de inversion', 'plan de ahorro', 'savings plan', 'sparplan', 'saveback', 'round up',
    'redondeo', 'compra de valores', 'orden de compra', 'orden de venta', 'buy order', 'sell order',
    'etf', 'acciones', 'msci', 'ishares', 'vanguard', 'xtrackers', 'amundi', 'bitcoin', 'ethereum',
    'crypto', 'indexa', 'myinvestor', 'degiro', 'fondo', 'bonos', 'letras del tesoro',
  ],
  'g-traspasos': ['traspaso', 'transferencia propia', 'entre mis cuentas', 'top up', 'recarga de saldo', 'revolut', 'wise', 'n26', 'bunq', 'monzo'],
};
