// Spanish option for the vendor panel (dashboard.html).
// Works by swapping visible English text for Spanish, including text the page adds later
// (toasts, lists, status). Switch with the button in the top bar; choice is saved on this phone.
(function () {
  const KEY = 'vendor_lang';
  let lang = null;
  try { lang = localStorage.getItem(KEY); } catch (e) {}
  if (!lang) lang = /^es\b/i.test(navigator.language || '') ? 'es' : 'en';

  const ES = {
    // top bar, header, tabs
    'Sign out': 'Cerrar sesión',
    'Your truck': 'Su truck',
    'Approved': 'Aprobado',
    'approved': 'Aprobado',
    'pending': 'Pendiente',
    'Pending': 'Pendiente',
    'Tell customers where you are today, update your menu and photos, and manage catering requests.': 'Diga a sus clientes dónde está hoy, actualice su menú y fotos, y maneje pedidos de catering.',
    'View your public page →': 'Ver su página pública →',
    '📍 Today': '📍 Hoy',
    '📋 My listing': '📋 Mi negocio',
    '🍽 Menu & photos': '🍽 Menú y fotos',
    '📅 Reservations': '📅 Reservaciones',
    '🍽️ Catering': '🍽️ Catering',
    '💳 Billing': '💳 Pagos',

    // Today tab
    'WHAT CUSTOMERS SEE RIGHT NOW': 'LO QUE VEN SUS CLIENTES AHORITA',
    "📍 I'm open now": '📍 Ya abrí',
    'Put me on the map': 'Ponerme en el mapa',
    '✅ Done for today': '✅ Ya terminé por hoy',
    'Take me off the map for now': 'Quitarme del mapa por ahora',
    '⛔ Closed today': '⛔ Cerrado hoy',
    'Not opening today': 'Hoy no abro',
    '⭐ Post a special': '⭐ Publicar especial',
    'Shows until midnight': 'Se muestra hasta medianoche',
    "🏠 I'm selling now": '🏠 Estoy vendiendo ahorita',
    'Show my spot until the time I pick': 'Mostrar mi lugar hasta la hora que yo escoja',
    '🛑 Stop selling': '🛑 Dejar de vender',
    'Hide my location now': 'Esconder mi ubicación ya',
    '📍 How long are you open?': '📍 ¿Cuánto tiempo va a estar abierto?',
    '🏠 How long are you selling?': '🏠 ¿Cuánto tiempo va a vender?',
    '1 hour': '1 hora',
    '2 hours': '2 horas',
    '3 hours': '3 horas',
    'Until...': 'Hasta...',
    'Where are you? (optional)': '¿Dónde está? (opcional)',
    "Pickup note (optional, don't type your full address)": 'Nota para recoger (opcional, no escriba su dirección completa)',
    '🏠 Your pin shows where your phone is, only until the time you picked. Then it disappears and your address is hidden again.': '🏠 Su pin sale donde está su teléfono, solo hasta la hora que escogió. Después se quita y su dirección queda escondida otra vez.',
    "We'll use your phone's location when you tap the button.": 'Usamos la ubicación de su teléfono cuando pique el botón.',
    '📍 Put me on the map': '📍 Ponerme en el mapa',
    '🏠 Start selling': '🏠 Empezar a vender',
    "⭐ Today's special": '⭐ Especial de hoy',
    'Post it': 'Publicar',
    'Remove special': 'Quitar especial',
    '📅 My spots this week': '📅 Mis lugares de la semana',
    "Add where you'll be and when. Your pin moves there on its own at that time, so you don't have to tap anything.": 'Agregue dónde va a estar y a qué hora. Su pin se mueve solo a ese lugar a esa hora, sin que tenga que picar nada.',
    'One day': 'Un solo día',
    'Start': 'Empieza',
    'End': 'Termina',
    '➕ Add this spot': '➕ Agregar este lugar',
    'Remove': 'Quitar',
    'No spots yet. Add your first one below.': 'Todavía no hay lugares. Agregue el primero abajo.',
    '↩️ Go back to my regular hours': '↩️ Volver a mi horario normal',
    'Easier: text': 'Más fácil: mande un mensaje al',
    'something like "here at Blackstone & Shields till 8" or "closed today" and we\'ll update it for you.': 'algo como "aquí en Blackstone y Shields hasta las 8" o "cerrado hoy" y nosotros lo actualizamos.',

    // status labels (truck-utils)
    'Closed now': 'Cerrado ahorita',
    'Done for today': 'Ya terminó por hoy',
    '🏠 Sells from home · not selling right now': '🏠 Vende desde casa · no está vendiendo ahorita',
    'Hours not posted': 'Sin horario',
    'Closed today': 'Cerrado hoy',
    'Closed for today': 'Cerrado por hoy',
    'Today': 'Hoy',
    'Tomorrow': 'Mañana',

    // Menu & photos
    'Menu': 'Menú',
    'Add your most popular items. Price and description are optional.': 'Agregue sus platillos más populares. El precio y la descripción son opcionales.',
    '+ Add item': '+ Agregar platillo',
    'Save menu': 'Guardar menú',
    'Photos': 'Fotos',
    'The first photo is your cover photo on the map and your page. Food and truck photos work best.': 'La primera foto es su portada en el mapa y en su página. Fotos de la comida y del truck funcionan mejor.',
    '📷 Add photos': '📷 Agregar fotos',
    'Cover': 'Portada',
    'Make cover': 'Hacer portada',
    'Delete': 'Borrar',
    'No photos yet.': 'Todavía no hay fotos.',

    // My listing
    'Basic information': 'Información básica',
    'Truck name': 'Nombre del truck',
    'What do you sell from?': '¿Desde dónde vende?',
    'Food truck': 'Food truck',
    'Trailer': 'Tráiler',
    'Pushcart (elotes, raspados, hot dogs)': 'Carrito (elotes, raspados, hot dogs)',
    'Bike cart (paletas, ice cream, coffee)': 'Triciclo (paletas, nieve, café)',
    'Canopy / puesto (same spot most days)': 'Toldo / puesto (mismo lugar casi todos los días)',
    'Pop-up (breweries, markets, events)': 'Pop-up (cervecerías, mercados, eventos)',
    'Cuisine type': 'Tipo de comida',
    'Select cuisine': 'Escoja tipo de comida',
    'Mexican': 'Mexicana',
    'Vietnamese': 'Vietnamita',
    'Pizza': 'Pizza',
    'Asian Street Food': 'Comida callejera asiática',
    'Mexican Street Food': 'Antojitos mexicanos',
    'Burgers': 'Hamburguesas',
    'Breakfast': 'Desayuno',
    'Thai': 'Tailandesa',
    'Italian': 'Italiana',
    'American': 'Americana',
    'Other': 'Otro',
    'Neighborhood': 'Colonia / zona',
    'Select neighborhood': 'Escoja zona',
    'Phone number': 'Teléfono',
    'Usual spot (address or cross streets)': 'Lugar de siempre (dirección o calles)',
    'Website (optional)': 'Sitio web (opcional)',
    'Facebook page link': 'Link de su página de Facebook',
    'Payment accepted': 'Formas de pago',
    'Cash': 'Efectivo',
    'Card': 'Tarjeta',
    'Description': 'Descripción',
    'Save changes': 'Guardar cambios',
    'Hours of operation': 'Horario',
    'Monday': 'Lunes', 'Tuesday': 'Martes', 'Wednesday': 'Miércoles', 'Thursday': 'Jueves', 'Friday': 'Viernes', 'Saturday': 'Sábado', 'Sunday': 'Domingo',
    'Closed': 'Cerrado',
    '📋 Copy Monday to every day': '📋 Copiar lunes a todos los días',
    '💾 Save hours': '💾 Guardar horario',
    '🏠 Do you sell from your home?': '🏠 ¿Vende desde su casa?',
    'If yes, we hide your address. Your pin only shows when you tap "I\'m selling now", and it disappears at the time you pick.': 'Si sí, escondemos su dirección. Su pin solo sale cuando pica "Estoy vendiendo ahorita" y se quita a la hora que usted escoja.',
    '🏠 Yes, I sell from home': '🏠 Sí, vendo desde mi casa',
    'Hide my address': 'Esconder mi dirección',
    '🚚 No, I have a usual spot': '🚚 No, tengo un lugar fijo',
    '📍 Your usual spot': '📍 Su lugar de siempre',
    'Where your pin sits when you haven\'t tapped "I\'m open now". Type the address or cross streets, or stand at your spot and use your phone\'s location.': 'Donde sale su pin cuando no ha picado "Ya abrí". Escriba la dirección o las calles, o párese en su lugar y use la ubicación de su teléfono.',
    '🔎 Find this address': '🔎 Buscar esta dirección',
    "📱 Use where I'm standing": '📱 Usar donde estoy parado',
    '💾 Save my usual spot': '💾 Guardar mi lugar de siempre',

    // Reservations & catering
    'Total': 'Total',
    'Confirmed': 'Confirmados',
    'All': 'Todos',
    'Upcoming': 'Próximos',
    'Declined': 'Rechazados',
    'Guest': 'Cliente',
    'Date & time': 'Fecha y hora',
    'Party': 'Personas',
    'Notes': 'Notas',
    'Status': 'Estado',
    'Actions': 'Acciones',
    'Loading...': 'Cargando...',
    'Customer': 'Cliente',
    'Event date': 'Fecha del evento',
    'Guests': 'Invitados',
    'Budget': 'Presupuesto',
    'Location': 'Lugar',
    'Commission': 'Comisión',
    'Commission owed': 'Comisión pendiente',
    'No reservations yet': 'Todavía no hay reservaciones',
    "When customers book a table, they'll show up here.": 'Cuando un cliente reserve, aparece aquí.',
    "When someone submits a catering request, it'll appear here.": 'Cuando alguien mande un pedido de catering, aparece aquí.',
    'No catering requests yet': 'Todavía no hay pedidos de catering',
    'No commission history yet': 'Todavía no hay historial de comisiones',
    '✓ Confirm': '✓ Confirmar',
    '✗ Decline': '✗ Rechazar',
    '✓ Paid': '✓ Pagado',
    'Unpaid': 'Sin pagar',
    'Pay fee now': 'Pagar cuota ahora',
    "* When you confirm, enter the price you agreed on with the customer. 559eats charges a 15% booking fee to your saved card (never more than 15% of the top of the customer's budget range).": '* Cuando confirme, escriba el precio que acordó con el cliente. 559eats cobra una cuota de 15% a su tarjeta guardada (nunca más del 15% del presupuesto más alto del cliente).',
    'Confirm this catering job': 'Confirmar este catering',
    'Price you agreed on with the customer ($)': 'Precio que acordó con el cliente ($)',
    'Cancel': 'Cancelar',
    'Confirm booking': 'Confirmar',
    "The 15% fee is never more than 15% of the top of the customer's budget range. See": 'La cuota de 15% nunca es más del 15% del presupuesto más alto del cliente. Vea los',
    'Terms': 'Términos',
    'Event': 'Evento',
    'Date': 'Fecha',

    // Billing
    '✨ Stand out on the map': '✨ Destaque en el mapa',
    "Sponsored trucks glow on the map and show up first in the list and search. The higher the plan, the bigger the glow. Cancel anytime; you keep it until the end of the month you paid for. Switching plans is prorated.": 'Los trucks patrocinados brillan en el mapa y salen primero en la lista y la búsqueda. Entre más alto el plan, más brilla. Cancele cuando quiera; lo mantiene hasta el final del mes que pagó. Si cambia de plan, se cobra la diferencia proporcional.',
    'Checking your plan...': 'Revisando su plan...',
    'You are on the free listing.': 'Tiene el listado gratis.',
    'Your plan': 'Su plan',
    'Choose': 'Escoger',
    'Upgrade': 'Subir de plan',
    'Switch': 'Cambiar',
    'Opening...': 'Abriendo...',
    'Finishing your upgrade...': 'Terminando su cambio de plan...',
    'Orange glow on your pin': 'Brillo naranja en su pin',
    'Listed above free trucks': 'Sale arriba de los trucks gratis',
    'Spotlight badge': 'Etiqueta Spotlight',
    'Gold glow + star': 'Brillo dorado + estrella',
    'Above Spotlight trucks': 'Sale arriba de los trucks Spotlight',
    'Featured badge': 'Etiqueta Featured',
    'Biggest pulsing gold glow': 'El brillo dorado más grande',
    'Bigger pin, name always showing': 'Pin más grande, nombre siempre visible',
    'Never hidden in clusters': 'Nunca se esconde entre otros pins',
    'Top of the list': 'Primero en la lista',
    'Cancel at end of month': 'Cancelar al final del mes',
    '💳 Payment method': '💳 Forma de pago',
    'Card on file': 'Tarjeta guardada',
    '— booking fees are charged automatically when you confirm catering bookings.': ', las cuotas se cobran solas cuando confirma un catering.',
    'No card on file': 'No hay tarjeta guardada',
    '— add one below so the 15% booking fee can be charged when you confirm a catering job.': ', agregue una abajo para poder cobrar la cuota de 15% cuando confirme un catering.',
    'How commissions work:': 'Cómo funcionan las comisiones:',
    'When you confirm a catering booking, you enter the price you agreed on with the customer, and 559eats charges a': 'Cuando confirma un catering, escribe el precio que acordó con el cliente, y 559eats cobra una',
    '15% booking fee': 'cuota de 15%',
    "on it to the card saved here (capped at 15% of the top of the customer's budget range). This is how we keep the platform running and free for customers.": 'a la tarjeta guardada aquí (máximo 15% del presupuesto más alto del cliente). Así mantenemos la plataforma funcionando y gratis para los clientes.',
    'Card details': 'Datos de la tarjeta',
    'Save payment method': 'Guardar forma de pago',
    '🔒 Secured by Stripe · We never store your card number': '🔒 Protegido por Stripe · Nunca guardamos el número de su tarjeta',
    'Commission history': 'Historial de comisiones',

    // login wall
    'You need to be logged in to view your dashboard.': 'Necesita iniciar sesión para ver su panel.',
    'Go to login →': 'Iniciar sesión →',

    // views card
    'looked at your truck on 559eats in the last 7 days': 'vieron su truck en 559eats en los últimos 7 días',
    ". Keep your hours and today's spot up to date so they find you open.": '. Mantenga su horario y su lugar de hoy al día para que lo encuentren abierto.',
    "👀 Your truck is on the map. Post your hours and today's spot so people who look you up can find you open.": '👀 Su truck ya está en el mapa. Ponga su horario y su lugar de hoy para que la gente que lo busque lo encuentre abierto.',

    // toasts and messages
    "Couldn't find that place. Try cross streets like 'Cedar & Jensen'.": "No encontramos ese lugar. Pruebe con calles, como 'Cedar & Jensen'.",
    "Couldn't find that. Try cross streets like 'Cedar & Jensen, Fresno'.": "No lo encontramos. Pruebe con calles, como 'Cedar & Jensen, Fresno'.",
    'Check your start and end time': 'Revise la hora de inicio y de fin',
    'Copied. Change any day that is different, then tap Save hours.': 'Copiado. Cambie los días que sean diferentes y pique Guardar horario.',
    'Could not save. Please sign in again.': 'No se pudo guardar. Inicie sesión otra vez.',
    'Cover photo updated': 'Portada actualizada',
    'Find an address or use your location first': 'Primero busque una dirección o use su ubicación',
    'Network error. Please try again.': 'Error de conexión. Intente otra vez.',
    'No restaurant linked to your account yet.': 'Todavía no hay un negocio conectado a su cuenta.',
    'One photo could not be uploaded': 'Una foto no se pudo subir',
    'Plan updated ✨': 'Plan actualizado ✨',
    'Something went wrong. Please try again.': 'Algo salió mal. Intente otra vez.',
    'Something went wrong': 'Algo salió mal',
    'Tap a day first': 'Primero pique un día',
    'Type an address or cross streets first': 'Primero escriba una dirección o calles',
    'Type where you will be': 'Escriba dónde va a estar',
    'Type your special first': 'Primero escriba su especial',
    'Up to 12 photos. Delete some first.': 'Máximo 12 fotos. Borre algunas primero.',
    'Your truck is glowing on the map ✨': 'Su truck ya brilla en el mapa ✨',
    '✅ Basic info saved!': '✅ ¡Información guardada!',
    '✅ Card saved.': '✅ Tarjeta guardada.',
    '✅ Confirmed! Reach out to the customer to finalize details.': '✅ ¡Confirmado! Comuníquese con el cliente para cerrar los detalles.',
    '✅ Hours saved!': '✅ ¡Horario guardado!',
    '✅ Usual spot saved!': '✅ ¡Lugar de siempre guardado!',
    '❌ Catering request declined.': '❌ Catering rechazado.',
    '📅 Spot added! Your pin moves there on its own.': '📅 ¡Lugar agregado! Su pin se mueve ahí solo.',
    '📷 Photos added': '📷 Fotos agregadas',
    '✅ Fee paid. Thanks!': '✅ Cuota pagada. ¡Gracias!',
    '✅ Reservation confirmed!': '✅ ¡Reservación confirmada!',
    '❌ Reservation declined.': '❌ Reservación rechazada.',
    '✅ Menu saved': '✅ Menú guardado',
    '⭐ Special posted': '⭐ Especial publicado',
    'Looking it up...': 'Buscando...',
    'Location is not available on this device': 'La ubicación no está disponible en este aparato',
    'Please allow location access, then try again': 'Permita el acceso a la ubicación e intente otra vez',
    'Got it. Set your usual spot below.': 'Listo. Ponga su lugar de siempre abajo.',
    'Getting your location...': 'Buscando su ubicación...',
    '🛑 Location hidden. See you next time!': '🛑 Ubicación escondida. ¡Hasta la próxima!',
    'Spot cleared. See you next time!': 'Lugar quitado. ¡Hasta la próxima!',
    '🟢 Marked open': '🟢 Marcado abierto',
    '⛔ Marked closed for today': '⛔ Marcado cerrado por hoy',
    'Back to your regular hours': 'De vuelta a su horario normal',
    '📱 Got your current location. Tap Save.': '📱 Ya tenemos su ubicación. Pique Guardar.',
    '📍 Your spot is live on the map!': '📍 ¡Su lugar ya está en el mapa!',
    '🏠 Address hidden. Tap "I\'m selling now" when you open.': '🏠 Dirección escondida. Pique "Estoy vendiendo ahorita" cuando abra.',
    'Could not confirm.': 'No se pudo confirmar.',
    'Failed to save card. Please try again.': 'No se pudo guardar la tarjeta. Intente otra vez.',
    'Billing is turned off in the demo.': 'Los pagos están apagados en el demo.',

    // confirm() dialogs
    'Remove this spot?': '¿Quitar este lugar?',
    'Hide your address? Your pin will only show while you tap "I\'m selling now".': '¿Esconder su dirección? Su pin solo va a salir cuando pique "Estoy vendiendo ahorita".',
    'Mark closed for the rest of today?': '¿Marcar cerrado por el resto del día?',
    'Delete this photo?': '¿Borrar esta foto?',
  };

  const PH = {
    'Blackstone & Shields, Walgreens lot': 'Blackstone y Shields, estacionamiento de Walgreens',
    'Knock at the side gate': 'Toque en la puerta de un lado',
    'Birria tacos 3 for $10 today only': 'Tacos de birria 3 por $10 solo hoy',
    'Where? e.g. Fresno City College or Cedar & Gettysburg': '¿Dónde? Ej. Fresno City College o Cedar y Gettysburg',
    'Item name': 'Nombre del platillo',
    'Short description (optional)': 'Descripción corta (opcional)',
    'Your truck name': 'Nombre de su truck',
    'Blackstone Ave & Shields Ave, Fresno': 'Blackstone Ave y Shields Ave, Fresno',
    'Blackstone & Shields, Fresno': 'Blackstone y Shields, Fresno',
    'What do you serve? What are you known for?': '¿Qué vende? ¿Por qué lo conocen?',
    'Price': 'Precio',
  };

  const DAY = { Mon: 'lun', Tue: 'mar', Wed: 'mié', Thu: 'jue', Fri: 'vie', Sat: 'sáb', Sun: 'dom' };
  const DAYL = { Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado', Sunday: 'domingo' };
  const RULES = [
    [/^Every (Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/, (m, d) => 'Cada ' + DAY[d]],
    [/^Every (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/, (m, d) => 'Cada ' + DAYL[d]],
    [/^Open now · until (.+)$/, (m, t) => 'Abierto · hasta las ' + t],
    [/^Here now · until (.+)$/, (m, t) => 'Aquí ahorita · hasta las ' + t],
    [/^At (.+) · until (.+)$/, (m, p, t) => 'En ' + p + ' · hasta las ' + t],
    [/^Next: (.+?) at (.+)$/, (m, t, p) => 'Sigue: ' + t + ' en ' + p],
    [/^Opens at (.+)$/, (m, t) => 'Abre a las ' + t],
    [/^(\d+) (people|person)$/, (m, n) => n + (n === '1' ? ' persona' : ' personas')],
    [/^\((\d+) tapped your pin on the map, (\d+) opened your page\)$/, (m, a, b) => '(' + a + ' picaron su pin en el mapa, ' + b + ' abrieron su página)'],
    [/^Got it \(accurate to about (\d+) m\)$/, (m, n) => 'Listo (con precisión de unos ' + n + ' m)'],
    [/^✅ Found: (.+)\. Tap Save\.$/, (m, a) => '✅ Encontrado: ' + a + '. Pique Guardar.'],
    [/^No truck is linked to (.+) yet\. Use the claim link we sent you, or email gabe@559eats\.com\.$/, (m, e) => 'Todavía no hay un truck conectado a ' + e + '. Use el link para reclamar que le mandamos, o escriba a gabe@559eats.com.'],
    [/^Canceled\. You stay featured until (.+)$/, (m, d) => 'Cancelado. Sigue destacado hasta el ' + d],
    [/^🏠 You're live! Your spot hides itself at (.+)$/, (m, t) => '🏠 ¡Ya está en el mapa! Su lugar se esconde solo a las ' + t],
    [/^Renews around (.+)\.$/, (m, d) => 'Se renueva alrededor del ' + d + '.'],
    [/^\(complimentary\) until (.+)\.$/, (m, d) => '(cortesía) hasta el ' + d + '.'],
    [/^until (.+)\. It won't renew\.$/, (m, d) => 'hasta el ' + d + '. No se va a renovar.'],
    [/^Agreed price (.+)$/, (m, p) => 'Precio acordado ' + p],
    [/^✓ Paid (.+)$/, (m, p) => '✓ Pagado ' + p],
    [/^Unpaid (.+)$/, (m, p) => 'Sin pagar ' + p],
    [/^559eats fee: (\$[\d.,]+)( \(capped at 15% of (\$[\d,.]+)\))?\. Charged to your saved card\.$/, (m, f, c, cap) => 'Cuota de 559eats: ' + f + (cap ? ' (máximo 15% de ' + cap + ')' : '') + '. Se cobra a su tarjeta guardada.'],
    [/^✅ Confirmed\. (\$[\d.,]+) fee charged to your card\.$/, (m, f) => '✅ Confirmado. Se cobró la cuota de ' + f + ' a su tarjeta.'],
    [/^✅ Confirmed\. Fee of (\$[\d.,]+) not charged yet: (.+)\. Add a card in Billing, then tap "Pay fee now"\.$/, (m, f, e) => '✅ Confirmado. La cuota de ' + f + ' no se ha cobrado: ' + e + '. Agregue una tarjeta en Pagos y pique "Pagar cuota ahora".'],
    [/^Couldn't charge: (.+)$/, (m, e) => 'No se pudo cobrar: ' + e],
  ];

  function tr(s) {
    if (lang !== 'es' || !s) return s;
    const t = s.trim();
    if (!t) return s;
    const bullet = t.match(/^(● |• )/);
    const core = bullet ? t.slice(bullet[0].length) : t;
    let out = ES[core] ?? ES[core.toLowerCase()];
    if (out === undefined) for (const [re, fn] of RULES) { const m = core.match(re); if (m) { out = fn(...m); break; } }
    if (out !== undefined && bullet) out = bullet[0] + out;
    if (out === undefined) return s;
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    return lead + out + tail;
  }

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);
  function walk(root) {
    if (lang !== 'es' || !root) return;
    if (root.nodeType === 3) { const n = tr(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n; return; }
    if (root.nodeType !== 1 || SKIP.has(root.tagName)) {
      if (root.nodeType === 1 && root.placeholder) translateAttr(root);
      return;
    }
    // user-typed content: menu rows and stop labels are values, so text nodes there are ours
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentNode && SKIP.has(n.parentNode.tagName) ? 2 : 1) });
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    nodes.forEach((n) => { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
    root.querySelectorAll('[placeholder]').forEach(translateAttr);
  }
  function translateAttr(el) {
    const p = el.getAttribute('placeholder');
    if (p && PH[p]) el.setAttribute('placeholder', PH[p]);
  }

  // confirm() popups
  const _confirm = window.confirm.bind(window);
  window.confirm = (m) => _confirm(tr(String(m)));

  function addToggle() {
    const nav = document.querySelector('.nav-right');
    if (!nav || document.getElementById('lang-btn')) return;
    const b = document.createElement('button');
    b.id = 'lang-btn'; b.className = 'logout-btn'; b.type = 'button';
    b.textContent = lang === 'es' ? 'English' : 'Español';
    b.style.marginRight = '6px';
    b.onclick = () => { try { localStorage.setItem(KEY, lang === 'es' ? 'en' : 'es'); } catch (e) {} location.reload(); };
    nav.insertBefore(b, nav.firstChild);
  }

  function start() {
    addToggle();
    if (lang !== 'es') return;
    document.documentElement.lang = 'es';
    document.title = '559eats · Panel del negocio';
    walk(document.body);
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') { const v = tr(m.target.nodeValue); if (v !== m.target.nodeValue) m.target.nodeValue = v; }
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.vendorTr = tr;
})();
