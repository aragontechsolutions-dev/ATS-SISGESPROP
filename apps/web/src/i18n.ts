import type { ImageKey } from './images';

/**
 * Idiomas de la landing (pedido del cliente del 28/11/2026): español por defecto, inglés, portugués
 * y alemán. Una dirección por idioma (/, /en/, /pt/, /de/), cada una prerenderizada (ADR-023).
 *
 * Este módulo tiene los textos FIJOS de la interfaz (botones, etiquetas, avisos, mensajes de error y
 * textos para lectores de pantalla). Los textos EDITABLES (portada, servicios, preguntas…) se
 * traducen desde el panel.
 *
 * Las traducciones al inglés, portugués (Brasil) y alemán son un BORRADOR para revisión del cliente
 * o de una persona nativa (decisión del usuario, 28/11/2026). El español es el texto original.
 */

export const LOCALES = ['es', 'en', 'pt', 'de'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

export interface LocaleInfo {
  /** Nombre del idioma en ese idioma (selector). */
  name: string;
  /** Atributo lang del documento. */
  htmlLang: string;
  /** og:locale. */
  ogLocale: string;
  /** Ruta de la versión en ese idioma. */
  path: string;
  /** Formato de números y montos. */
  numberLocale: string;
}

export const LOCALE_INFO: Record<Locale, LocaleInfo> = {
  es: { name: 'Español', htmlLang: 'es', ogLocale: 'es_UY', path: '/', numberLocale: 'es-UY' },
  en: { name: 'English', htmlLang: 'en', ogLocale: 'en_US', path: '/en/', numberLocale: 'en-US' },
  pt: { name: 'Português', htmlLang: 'pt-BR', ogLocale: 'pt_BR', path: '/pt/', numberLocale: 'pt-BR' },
  de: { name: 'Deutsch', htmlLang: 'de', ogLocale: 'de_DE', path: '/de/', numberLocale: 'de-DE' },
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

/** Idioma según la ruta: /en/…, /pt/…, /de/… ; cualquier otra, español. */
export function localeFromPath(pathname: string): Locale {
  const first = pathname.split('/').filter(Boolean)[0];
  return isLocale(first) && first !== DEFAULT_LOCALE ? first : DEFAULT_LOCALE;
}

export interface UiStrings {
  skipLink: string;
  provisionalBanner: string;
  header: {
    homeAria: (brand: string) => string;
    menu: string;
    close: string;
    mobileNavAria: string;
    mainNavAria: string;
    clientAccess: string;
    clientAccessSoon: string;
    clientAccessTitle: string;
    languageNavAria: string;
  };
  hero: { badgesAria: string };
  services: { level: (n: number) => string };
  testimonials: { title: string };
  footer: { privacy: string; terms: string; mapAttribution: string; defaultTagline: string; logoAlt: (brand: string) => string };
  coverage: {
    notChosen: string;
    calculating: string;
    distance: string;
    travelPerVisit: string;
    useInQuoter: string;
    clearLocation: string;
    cantUseMapBefore: string;
    cantUseMapLink: string;
    cantUseMapAfter: string;
    outside: string;
    cannotCalc: string;
    mapLoading: string;
    mapLater: string;
    mapAriaInteractive: string;
    mapAriaRegion: string;
    baseTooltip: (label: string) => string;
    yourProperty: string;
  };
  quoter: {
    step1: string;
    step2: string;
    step3: string;
    pointChosen: string;
    change: string;
    chooseOnMap: string;
    calculating: string;
    see: string;
    completeSteps: string;
    resultEyebrow: string;
    low: string;
    high: string;
    annual: string;
    distanceNote: (km: string) => string;
    cannotCalc: string;
  };
  contact: {
    attachEstimate: string;
    name: string;
    email: string;
    phone: string;
    residenceCountry: string;
    propertyLocation: string;
    propertyLocationHint: string;
    propertyType: string;
    choose: string;
    segments: Record<'Apartamento' | 'Casa' | 'Chacra', string>;
    message: string;
    consentBefore: string;
    consentLink: string;
    consentAfter: string;
    turnstileHint: string;
    completeCaptcha: string;
    sending: string;
    send: string;
    sent: string;
    cannotSend: string;
  };
  api: Record<400 | 403 | 404 | 422 | 429 | 503 | 0, string> & { default: string; notConfigured: string };
  waking: string;
  whatsapp: { label: string; newTab: string };
  imageAlt: Record<ImageKey, string>;
  /** Nombres de los tipos de propiedad (datos fijos, no se editan en el panel). Español: el publicado. */
  propertyTypeNames: Partial<Record<string, string>>;
}

const es: UiStrings = {
  skipLink: 'Saltar al contenido',
  provisionalBanner: 'Versión de vista previa · Contenido provisorio pendiente de aprobación del cliente',
  header: {
    homeAria: (brand) => `${brand}, ir al inicio`,
    menu: 'Menú',
    close: 'Cerrar',
    mobileNavAria: 'Principal (móvil)',
    mainNavAria: 'Principal',
    clientAccess: 'Acceso clientes',
    clientAccessSoon: 'Pronto',
    clientAccessTitle: 'El portal de propietarios estará disponible próximamente',
    languageNavAria: 'Idioma',
  },
  hero: { badgesAria: 'Garantías' },
  services: { level: (n) => `Nivel ${n}` },
  testimonials: { title: 'Lo que dicen nuestros clientes' },
  footer: {
    privacy: 'Política de privacidad',
    terms: 'Términos y condiciones',
    mapAttribution: 'Mapa: © colaboradores de OpenStreetMap.',
    defaultTagline: 'Gestión de propiedades · Uruguay',
    logoAlt: (brand) => `${brand} Gestión de Propiedades`,
  },
  coverage: {
    notChosen: 'Todavía no elegiste una ubicación.',
    calculating: 'Calculando…',
    distance: 'Distancia aproximada',
    travelPerVisit: 'Viático por visita',
    useInQuoter: 'Usar en el cotizador',
    clearLocation: 'Borrar ubicación',
    cantUseMapBefore: '¿No puedes usar el mapa?',
    cantUseMapLink: 'Escríbenos',
    cantUseMapAfter: 'y te ayudamos.',
    outside: 'La ubicación elegida está fuera de Uruguay.',
    cannotCalc: 'No pudimos calcular la distancia.',
    mapLoading: 'Cargando mapa…',
    mapLater: 'El mapa se carga al llegar a esta sección.',
    mapAriaInteractive: 'Mapa de Uruguay. Haz clic o toca donde está tu propiedad.',
    mapAriaRegion: 'Mapa de Uruguay con la zona de cobertura y nuestra base de operaciones.',
    baseTooltip: (label) => `Base de operaciones: ${label}`,
    yourProperty: 'Tu propiedad',
  },
  quoter: {
    step1: '1. Tipo de propiedad',
    step2: '2. Nivel de servicio',
    step3: '3. Ubicación',
    pointChosen: 'Ubicación elegida en el mapa',
    change: 'Cambiar',
    chooseOnMap: 'Elegir en el mapa',
    calculating: 'Calculando…',
    see: 'Ver estimación',
    completeSteps: 'Completa los tres pasos para ver la estimación.',
    resultEyebrow: 'Estimación preliminar · sin IVA',
    low: 'Abono mensual · temporada baja',
    high: 'Abono mensual · temporada alta',
    annual: 'Total anual estimado',
    distanceNote: (km) => `Distancia aproximada desde la base: ${km} km. Importes en USD, sin IVA.`,
    cannotCalc: 'No pudimos calcular la estimación.',
  },
  contact: {
    attachEstimate: 'Adjuntaremos tu estimación del cotizador a la consulta.',
    name: 'Nombre y apellido',
    email: 'Email',
    phone: 'Teléfono (opcional)',
    residenceCountry: 'País de residencia (opcional)',
    propertyLocation: 'Ubicación del inmueble (opcional)',
    propertyLocationHint: 'Localidad o zona. No hace falta la dirección exacta.',
    propertyType: 'Tipo de propiedad',
    choose: 'Elegir…',
    segments: { Apartamento: 'Apartamento', Casa: 'Casa', Chacra: 'Chacra' },
    message: 'Mensaje (opcional)',
    consentBefore: 'Acepto que mis datos se usen para responder esta consulta, según la',
    consentLink: 'política de privacidad',
    consentAfter: '(Ley N.º 18.331).',
    turnstileHint: 'La verificación anti-spam aparece al completar el formulario.',
    completeCaptcha: 'Completa la verificación anti-spam.',
    sending: 'Enviando…',
    send: 'Enviar consulta',
    sent: 'Recibimos tu consulta. Te contactaremos a la brevedad.',
    cannotSend: 'No pudimos enviar la consulta.',
  },
  api: {
    400: 'Revisa los datos ingresados.',
    403: 'No pudimos verificar que la consulta la envía una persona. Recarga la página e intenta de nuevo.',
    404: 'Todavía no hay una tarifa publicada para esa combinación. Escríbenos y te cotizamos.',
    422: 'La ubicación elegida está fuera de Uruguay.',
    429: 'Hiciste muchas consultas seguidas. Espera un minuto y vuelve a intentar.',
    503: 'El cotizador todavía no está disponible. Escríbenos y te cotizamos.',
    0: 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo en un minuto.',
    default: 'No pudimos completar la consulta. Intenta de nuevo en unos minutos.',
    notConfigured: 'Servicio no configurado.',
  },
  waking: 'Conectando con el servidor… la primera vez puede tardar hasta un minuto.',
  whatsapp: { label: 'Escríbenos por WhatsApp', newTab: ' (se abre en otra pestaña)' },
  propertyTypeNames: {},
  imageAlt: {
    'casa-piscina-jardin': 'Casa contemporánea con piscina y jardín',
    'casa-colinas': 'Casa entre colinas y rocas, con piscina',
    'galeria-laguna': 'Galería con parrillero y vista a una laguna',
    'living-hogar': 'Living luminoso con hogar y ventanales al jardín',
    'cocina-parrillero': 'Cocina y comedor con parrillero',
    'casa-hormigon-madera': 'Casa de hormigón y madera con jardín',
    'casa-bosque': 'Casa de hormigón en un bosque, con deck exterior',
    'penthouse-terraza': 'Terraza de un penthouse con vista al puerto',
    'casa-piedra-campo': 'Casa de piedra en el campo, con galería y piscina',
    'casa-frente-mar': 'Casa frente al mar con deck y piscina sobre las dunas',
    'oficina-administracion': 'Escritorio con documentación contable y gráficos',
    'inspeccion-cocina': 'Inspección de una cocina con planilla de control',
    'inspeccion-exterior-piedra': 'Inspección exterior de una casa de piedra con piscina',
    'inspeccion-exterior-tablet': 'Inspección exterior de una vivienda con tableta',
    'inspeccion-azotea': 'Inspección de una azotea con techo verde',
    'inspeccion-tablero': 'Revisión de un tablero eléctrico',
  },
};

const en: UiStrings = {
  skipLink: 'Skip to content',
  provisionalBanner: 'Preview version · Provisional content pending client approval',
  header: {
    homeAria: (brand) => `${brand}, go to home`,
    menu: 'Menu',
    close: 'Close',
    mobileNavAria: 'Main (mobile)',
    mainNavAria: 'Main',
    clientAccess: 'Client access',
    clientAccessSoon: 'Soon',
    clientAccessTitle: 'The owners’ portal will be available soon',
    languageNavAria: 'Language',
  },
  hero: { badgesAria: 'Guarantees' },
  services: { level: (n) => `Level ${n}` },
  testimonials: { title: 'What our clients say' },
  footer: {
    privacy: 'Privacy policy',
    terms: 'Terms and conditions',
    mapAttribution: 'Map: © OpenStreetMap contributors.',
    defaultTagline: 'Property management · Uruguay',
    logoAlt: (brand) => `${brand} Property Management`,
  },
  coverage: {
    notChosen: 'You haven’t chosen a location yet.',
    calculating: 'Calculating…',
    distance: 'Approximate distance',
    travelPerVisit: 'Travel cost per visit',
    useInQuoter: 'Use in the estimator',
    clearLocation: 'Clear location',
    cantUseMapBefore: 'Can’t use the map?',
    cantUseMapLink: 'Write to us',
    cantUseMapAfter: 'and we’ll help you.',
    outside: 'The selected location is outside Uruguay.',
    cannotCalc: 'We couldn’t calculate the distance.',
    mapLoading: 'Loading map…',
    mapLater: 'The map loads when you reach this section.',
    mapAriaInteractive: 'Map of Uruguay. Click or tap where your property is.',
    mapAriaRegion: 'Map of Uruguay showing our coverage area and operations base.',
    baseTooltip: (label) => `Operations base: ${label}`,
    yourProperty: 'Your property',
  },
  quoter: {
    step1: '1. Property type',
    step2: '2. Service level',
    step3: '3. Location',
    pointChosen: 'Location selected on the map',
    change: 'Change',
    chooseOnMap: 'Choose on the map',
    calculating: 'Calculating…',
    see: 'See estimate',
    completeSteps: 'Complete the three steps to see the estimate.',
    resultEyebrow: 'Preliminary estimate · excl. VAT',
    low: 'Monthly fee · low season',
    high: 'Monthly fee · high season',
    annual: 'Estimated annual total',
    distanceNote: (km) => `Approximate distance from our base: ${km} km. Amounts in USD, excluding VAT.`,
    cannotCalc: 'We couldn’t calculate the estimate.',
  },
  contact: {
    attachEstimate: 'We’ll attach your estimate to the enquiry.',
    name: 'Full name',
    email: 'Email',
    phone: 'Phone (optional)',
    residenceCountry: 'Country of residence (optional)',
    propertyLocation: 'Property location (optional)',
    propertyLocationHint: 'Town or area. The exact address isn’t needed.',
    propertyType: 'Property type',
    choose: 'Choose…',
    segments: { Apartamento: 'Apartment', Casa: 'House', Chacra: 'Farm (chacra)' },
    message: 'Message (optional)',
    consentBefore: 'I agree that my data may be used to answer this enquiry, in accordance with the',
    consentLink: 'privacy policy',
    consentAfter: '(Uruguayan Law No. 18,331).',
    turnstileHint: 'The anti-spam check appears when you fill in the form.',
    completeCaptcha: 'Please complete the anti-spam check.',
    sending: 'Sending…',
    send: 'Send enquiry',
    sent: 'We’ve received your enquiry. We’ll be in touch shortly.',
    cannotSend: 'We couldn’t send your enquiry.',
  },
  api: {
    400: 'Please check the details you entered.',
    403: 'We couldn’t verify that the enquiry was sent by a person. Reload the page and try again.',
    404: 'There is no published rate for that combination yet. Write to us and we’ll prepare a quote.',
    422: 'The selected location is outside Uruguay.',
    429: 'You’ve made too many requests in a row. Wait a minute and try again.',
    503: 'The estimator isn’t available yet. Write to us and we’ll prepare a quote.',
    0: 'We couldn’t connect to the server. Check your connection and try again in a minute.',
    default: 'We couldn’t complete the request. Please try again in a few minutes.',
    notConfigured: 'Service not configured.',
  },
  waking: 'Connecting to the server… the first time it may take up to a minute.',
  whatsapp: { label: 'Message us on WhatsApp', newTab: ' (opens in a new tab)' },
  propertyTypeNames: {
    APTO_TORRE: 'Apartment in a tower block',
    CASA_150_300: 'House 150–300 m² with pool',
    CASA_PREMIUM: 'Premium house 400–700 m²',
    MANSION_CHACRA: 'Mansion or farm estate with staff',
    CHACRA_PRODUCTIVA: 'Working farm or multiple plots',
  },
  imageAlt: {
    'casa-piscina-jardin': 'Contemporary house with pool and garden',
    'casa-colinas': 'House among hills and rocks, with a pool',
    'galeria-laguna': 'Covered terrace with barbecue and a lagoon view',
    'living-hogar': 'Bright living room with fireplace and windows onto the garden',
    'cocina-parrillero': 'Kitchen and dining room with barbecue grill',
    'casa-hormigon-madera': 'Concrete and wood house with garden',
    'casa-bosque': 'Concrete house in a forest, with an outdoor deck',
    'penthouse-terraza': 'Penthouse terrace overlooking the harbour',
    'casa-piedra-campo': 'Stone country house with a covered terrace and pool',
    'casa-frente-mar': 'Beachfront house with deck and pool on the dunes',
    'oficina-administracion': 'Desk with accounting documents and charts',
    'inspeccion-cocina': 'Kitchen inspection with a checklist',
    'inspeccion-exterior-piedra': 'Exterior inspection of a stone house with pool',
    'inspeccion-exterior-tablet': 'Exterior inspection of a home with a tablet',
    'inspeccion-azotea': 'Inspection of a rooftop with a green roof',
    'inspeccion-tablero': 'Inspection of an electrical panel',
  },
};

const pt: UiStrings = {
  skipLink: 'Pular para o conteúdo',
  provisionalBanner: 'Versão de pré-visualização · Conteúdo provisório pendente de aprovação do cliente',
  header: {
    homeAria: (brand) => `${brand}, ir para o início`,
    menu: 'Menu',
    close: 'Fechar',
    mobileNavAria: 'Principal (celular)',
    mainNavAria: 'Principal',
    clientAccess: 'Acesso de clientes',
    clientAccessSoon: 'Em breve',
    clientAccessTitle: 'O portal de proprietários estará disponível em breve',
    languageNavAria: 'Idioma',
  },
  hero: { badgesAria: 'Garantias' },
  services: { level: (n) => `Nível ${n}` },
  testimonials: { title: 'O que dizem nossos clientes' },
  footer: {
    privacy: 'Política de privacidade',
    terms: 'Termos e condições',
    mapAttribution: 'Mapa: © colaboradores do OpenStreetMap.',
    defaultTagline: 'Gestão de imóveis · Uruguai',
    logoAlt: (brand) => `${brand} Gestão de Imóveis`,
  },
  coverage: {
    notChosen: 'Você ainda não escolheu uma localização.',
    calculating: 'Calculando…',
    distance: 'Distância aproximada',
    travelPerVisit: 'Custo de deslocamento por visita',
    useInQuoter: 'Usar no simulador',
    clearLocation: 'Apagar localização',
    cantUseMapBefore: 'Não consegue usar o mapa?',
    cantUseMapLink: 'Escreva para nós',
    cantUseMapAfter: 'e ajudamos você.',
    outside: 'A localização escolhida está fora do Uruguai.',
    cannotCalc: 'Não foi possível calcular a distância.',
    mapLoading: 'Carregando mapa…',
    mapLater: 'O mapa carrega ao chegar a esta seção.',
    mapAriaInteractive: 'Mapa do Uruguai. Clique ou toque onde fica o seu imóvel.',
    mapAriaRegion: 'Mapa do Uruguai com a área de atendimento e nossa base de operações.',
    baseTooltip: (label) => `Base de operações: ${label}`,
    yourProperty: 'Seu imóvel',
  },
  quoter: {
    step1: '1. Tipo de imóvel',
    step2: '2. Nível de serviço',
    step3: '3. Localização',
    pointChosen: 'Localização escolhida no mapa',
    change: 'Alterar',
    chooseOnMap: 'Escolher no mapa',
    calculating: 'Calculando…',
    see: 'Ver estimativa',
    completeSteps: 'Complete as três etapas para ver a estimativa.',
    resultEyebrow: 'Estimativa preliminar · sem impostos',
    low: 'Mensalidade · baixa temporada',
    high: 'Mensalidade · alta temporada',
    annual: 'Total anual estimado',
    distanceNote: (km) => `Distância aproximada da base: ${km} km. Valores em USD, sem impostos (IVA).`,
    cannotCalc: 'Não foi possível calcular a estimativa.',
  },
  contact: {
    attachEstimate: 'Anexaremos sua estimativa à consulta.',
    name: 'Nome e sobrenome',
    email: 'E-mail',
    phone: 'Telefone (opcional)',
    residenceCountry: 'País de residência (opcional)',
    propertyLocation: 'Localização do imóvel (opcional)',
    propertyLocationHint: 'Cidade ou região. Não é preciso o endereço exato.',
    propertyType: 'Tipo de imóvel',
    choose: 'Escolher…',
    segments: { Apartamento: 'Apartamento', Casa: 'Casa', Chacra: 'Chácara' },
    message: 'Mensagem (opcional)',
    consentBefore: 'Aceito que meus dados sejam usados para responder a esta consulta, conforme a',
    consentLink: 'política de privacidade',
    consentAfter: '(Lei uruguaia nº 18.331).',
    turnstileHint: 'A verificação anti-spam aparece ao preencher o formulário.',
    completeCaptcha: 'Complete a verificação anti-spam.',
    sending: 'Enviando…',
    send: 'Enviar consulta',
    sent: 'Recebemos sua consulta. Entraremos em contato em breve.',
    cannotSend: 'Não foi possível enviar a consulta.',
  },
  api: {
    400: 'Verifique os dados informados.',
    403: 'Não foi possível verificar que a consulta foi enviada por uma pessoa. Recarregue a página e tente novamente.',
    404: 'Ainda não há uma tarifa publicada para essa combinação. Escreva para nós e faremos um orçamento.',
    422: 'A localização escolhida está fora do Uruguai.',
    429: 'Você fez muitas consultas seguidas. Aguarde um minuto e tente novamente.',
    503: 'O simulador ainda não está disponível. Escreva para nós e faremos um orçamento.',
    0: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente em um minuto.',
    default: 'Não foi possível concluir a consulta. Tente novamente em alguns minutos.',
    notConfigured: 'Serviço não configurado.',
  },
  waking: 'Conectando ao servidor… na primeira vez pode levar até um minuto.',
  whatsapp: { label: 'Fale conosco pelo WhatsApp', newTab: ' (abre em outra aba)' },
  propertyTypeNames: {
    APTO_TORRE: 'Apartamento em edifício',
    CASA_150_300: 'Casa de 150–300 m² com piscina',
    CASA_PREMIUM: 'Casa premium de 400–700 m²',
    MANSION_CHACRA: 'Mansão ou chácara com funcionários',
    CHACRA_PRODUCTIVA: 'Chácara produtiva ou vários lotes',
  },
  imageAlt: {
    'casa-piscina-jardin': 'Casa contemporânea com piscina e jardim',
    'casa-colinas': 'Casa entre colinas e rochas, com piscina',
    'galeria-laguna': 'Varanda com churrasqueira e vista para uma lagoa',
    'living-hogar': 'Sala de estar iluminada com lareira e janelas para o jardim',
    'cocina-parrillero': 'Cozinha e sala de jantar com churrasqueira',
    'casa-hormigon-madera': 'Casa de concreto e madeira com jardim',
    'casa-bosque': 'Casa de concreto em um bosque, com deck externo',
    'penthouse-terraza': 'Terraço de cobertura com vista para o porto',
    'casa-piedra-campo': 'Casa de pedra no campo, com varanda e piscina',
    'casa-frente-mar': 'Casa à beira-mar com deck e piscina sobre as dunas',
    'oficina-administracion': 'Mesa com documentos contábeis e gráficos',
    'inspeccion-cocina': 'Inspeção de uma cozinha com planilha de controle',
    'inspeccion-exterior-piedra': 'Inspeção externa de uma casa de pedra com piscina',
    'inspeccion-exterior-tablet': 'Inspeção externa de uma residência com tablet',
    'inspeccion-azotea': 'Inspeção de uma cobertura com telhado verde',
    'inspeccion-tablero': 'Revisão de um quadro elétrico',
  },
};

const de: UiStrings = {
  skipLink: 'Zum Inhalt springen',
  provisionalBanner: 'Vorschauversion · Vorläufige Inhalte, Freigabe durch den Kunden ausstehend',
  header: {
    homeAria: (brand) => `${brand}, zur Startseite`,
    menu: 'Menü',
    close: 'Schließen',
    mobileNavAria: 'Hauptnavigation (mobil)',
    mainNavAria: 'Hauptnavigation',
    clientAccess: 'Kundenzugang',
    clientAccessSoon: 'Bald',
    clientAccessTitle: 'Das Eigentümerportal ist in Kürze verfügbar',
    languageNavAria: 'Sprache',
  },
  hero: { badgesAria: 'Garantien' },
  services: { level: (n) => `Stufe ${n}` },
  testimonials: { title: 'Das sagen unsere Kunden' },
  footer: {
    privacy: 'Datenschutzerklärung',
    terms: 'Allgemeine Geschäftsbedingungen',
    mapAttribution: 'Karte: © OpenStreetMap-Mitwirkende.',
    defaultTagline: 'Immobilienverwaltung · Uruguay',
    logoAlt: (brand) => `${brand} Immobilienverwaltung`,
  },
  coverage: {
    notChosen: 'Sie haben noch keinen Standort gewählt.',
    calculating: 'Wird berechnet…',
    distance: 'Ungefähre Entfernung',
    travelPerVisit: 'Fahrtkosten pro Besuch',
    useInQuoter: 'Im Kostenrechner verwenden',
    clearLocation: 'Standort löschen',
    cantUseMapBefore: 'Sie können die Karte nicht nutzen?',
    cantUseMapLink: 'Schreiben Sie uns',
    cantUseMapAfter: 'und wir helfen Ihnen.',
    outside: 'Der gewählte Standort liegt außerhalb von Uruguay.',
    cannotCalc: 'Die Entfernung konnte nicht berechnet werden.',
    mapLoading: 'Karte wird geladen…',
    mapLater: 'Die Karte wird geladen, wenn Sie diesen Abschnitt erreichen.',
    mapAriaInteractive: 'Karte von Uruguay. Klicken oder tippen Sie auf den Standort Ihrer Immobilie.',
    mapAriaRegion: 'Karte von Uruguay mit unserem Einsatzgebiet und unserem Standort.',
    baseTooltip: (label) => `Unser Standort: ${label}`,
    yourProperty: 'Ihre Immobilie',
  },
  quoter: {
    step1: '1. Art der Immobilie',
    step2: '2. Leistungsstufe',
    step3: '3. Standort',
    pointChosen: 'Standort auf der Karte gewählt',
    change: 'Ändern',
    chooseOnMap: 'Auf der Karte wählen',
    calculating: 'Wird berechnet…',
    see: 'Schätzung anzeigen',
    completeSteps: 'Füllen Sie die drei Schritte aus, um die Schätzung zu sehen.',
    resultEyebrow: 'Vorläufige Schätzung · ohne MwSt.',
    low: 'Monatliche Gebühr · Nebensaison',
    high: 'Monatliche Gebühr · Hochsaison',
    annual: 'Geschätzter Jahresbetrag',
    distanceNote: (km) => `Ungefähre Entfernung von unserem Standort: ${km} km. Beträge in USD, ohne MwSt.`,
    cannotCalc: 'Die Schätzung konnte nicht berechnet werden.',
  },
  contact: {
    attachEstimate: 'Wir fügen Ihre Schätzung der Anfrage bei.',
    name: 'Vor- und Nachname',
    email: 'E-Mail',
    phone: 'Telefon (optional)',
    residenceCountry: 'Wohnsitzland (optional)',
    propertyLocation: 'Lage der Immobilie (optional)',
    propertyLocationHint: 'Ort oder Gegend. Die genaue Adresse ist nicht nötig.',
    propertyType: 'Art der Immobilie',
    choose: 'Bitte wählen…',
    segments: { Apartamento: 'Wohnung', Casa: 'Haus', Chacra: 'Landgut (Chacra)' },
    message: 'Nachricht (optional)',
    consentBefore: 'Ich bin damit einverstanden, dass meine Daten zur Beantwortung dieser Anfrage verwendet werden, gemäß der',
    consentLink: 'Datenschutzerklärung',
    consentAfter: '(uruguayisches Gesetz Nr. 18.331).',
    turnstileHint: 'Die Spam-Prüfung erscheint, wenn Sie das Formular ausfüllen.',
    completeCaptcha: 'Bitte schließen Sie die Spam-Prüfung ab.',
    sending: 'Wird gesendet…',
    send: 'Anfrage senden',
    sent: 'Wir haben Ihre Anfrage erhalten und melden uns in Kürze bei Ihnen.',
    cannotSend: 'Ihre Anfrage konnte nicht gesendet werden.',
  },
  api: {
    400: 'Bitte überprüfen Sie Ihre Angaben.',
    403: 'Wir konnten nicht bestätigen, dass die Anfrage von einer Person stammt. Laden Sie die Seite neu und versuchen Sie es erneut.',
    404: 'Für diese Kombination ist noch kein Tarif veröffentlicht. Schreiben Sie uns, wir erstellen Ihnen ein Angebot.',
    422: 'Der gewählte Standort liegt außerhalb von Uruguay.',
    429: 'Sie haben zu viele Anfragen hintereinander gestellt. Warten Sie eine Minute und versuchen Sie es erneut.',
    503: 'Der Kostenrechner ist noch nicht verfügbar. Schreiben Sie uns, wir erstellen Ihnen ein Angebot.',
    0: 'Keine Verbindung zum Server. Prüfen Sie Ihre Verbindung und versuchen Sie es in einer Minute erneut.',
    default: 'Die Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es in einigen Minuten erneut.',
    notConfigured: 'Dienst nicht konfiguriert.',
  },
  waking: 'Verbindung zum Server wird hergestellt… beim ersten Mal kann es bis zu einer Minute dauern.',
  whatsapp: { label: 'Schreiben Sie uns auf WhatsApp', newTab: ' (öffnet in einem neuen Tab)' },
  propertyTypeNames: {
    APTO_TORRE: 'Wohnung in einem Hochhaus',
    CASA_150_300: 'Haus 150–300 m² mit Pool',
    CASA_PREMIUM: 'Premium-Haus 400–700 m²',
    MANSION_CHACRA: 'Villa oder Landgut mit Personal',
    CHACRA_PRODUCTIVA: 'Landwirtschaftsbetrieb oder mehrere Grundstücke',
  },
  imageAlt: {
    'casa-piscina-jardin': 'Modernes Haus mit Pool und Garten',
    'casa-colinas': 'Haus zwischen Hügeln und Felsen, mit Pool',
    'galeria-laguna': 'Überdachte Terrasse mit Grill und Blick auf eine Lagune',
    'living-hogar': 'Helles Wohnzimmer mit Kamin und Fenstern zum Garten',
    'cocina-parrillero': 'Küche und Essbereich mit Grill',
    'casa-hormigon-madera': 'Haus aus Beton und Holz mit Garten',
    'casa-bosque': 'Betonhaus im Wald, mit Außendeck',
    'penthouse-terraza': 'Penthouse-Terrasse mit Blick auf den Hafen',
    'casa-piedra-campo': 'Steinhaus auf dem Land, mit überdachter Terrasse und Pool',
    'casa-frente-mar': 'Haus am Meer mit Deck und Pool auf den Dünen',
    'oficina-administracion': 'Schreibtisch mit Buchhaltungsunterlagen und Diagrammen',
    'inspeccion-cocina': 'Inspektion einer Küche mit Prüfliste',
    'inspeccion-exterior-piedra': 'Außeninspektion eines Steinhauses mit Pool',
    'inspeccion-exterior-tablet': 'Außeninspektion eines Hauses mit Tablet',
    'inspeccion-azotea': 'Inspektion einer Dachterrasse mit Gründach',
    'inspeccion-tablero': 'Prüfung eines Stromverteilers',
  },
};

export const UI: Record<Locale, UiStrings> = { es, en, pt, de };

/**
 * Idioma activo. Se fija UNA vez antes de renderizar: en el navegador según la ruta (entry-client)
 * y en el prerender una vez por idioma (entry-server). Los componentes leen `ui` al renderizar
 * (enlace vivo de ES modules), así no hace falta un contexto de React.
 */
export let locale: Locale = DEFAULT_LOCALE;
export let ui: UiStrings = es;

export function setLocale(l: Locale): void {
  locale = l;
  ui = UI[l];
}
