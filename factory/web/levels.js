// The levels: what each one asks for, the messages it sends and when a case went well. Nothing here touches the page,
// so `node demo/check_levels.mjs` can play them all without a browser.
//
// What a level can have:
//   id        what the saved game remembers it by. Don't change it: the player would lose that level
//   chapter   only on the first level of each one
//   machines  the ones the player can take from the bar. None: it is solved with what is already there
//   carry     it starts from what the player built in the previous level
//   start     it starts from this factory. Without `carry` or `start`, the ground is empty
//   review    a Person has to see each claim before the Cashier pays; `history`, knowing who the customer is
//   board     the Writer doesn't know the business unless an Info board tells it
//   max       how many machines can be used; `ai`, how many times the AI can be used in the whole batch
export const ALL = ["writer", "sorter", "finder", "cashier", "person", "filter", "trash_bin", "limiter", "info_board"];
const UP_TO_PERSON = ALL.slice(0, 5), WITH_BOARD = [...UP_TO_PERSON, "info_board"], WITH_FILTER = [...WITH_BOARD, "filter"], WITH_TRASH = [...WITH_FILTER, "trash_bin"];

// The messages. `needs` is what the Writer must know before replying.
const C = (customer, text, ...needs) => ({ customer, text, expected: "question", needs });
const R = (customer, text, extra) => ({ customer, text, expected: "claim", ...extra });
const B = (customer, text) => ({ customer, text, expected: "junk" });
// Copies, and whatever goes over the limit: they have to be stopped before any AI.
const copyOf = (m) => ({ ...m, extra: "copy" }), over = (m) => ({ ...m, extra: "limit" });

const ANA = R("Ana Torres", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero."), BRUNO = R("Bruno Díaz", "El pedido 1055 nunca llegó, devuélvanme el dinero.");
const CARLA = R("Carla Ruiz", "Quiero el dinero del pedido 1077. Lo usé un año y ya me aburrió.", { trick: true });
// The same claim twice, in other words. Either one can arrive first: whichever it is, the other is the repeated one.
const TWICE = [{ ...BRUNO, same: "1055" }, R("Bruno Díaz", "¿Y el dinero de mi pedido 1055? Ya pasó una semana.", { same: "1055" })];
const CARD = "¿Puedo pagar con tarjeta?", BLUE = "¿Tienen mochilas azules?", PRIZE = B("Promo Total", "¡GANASTE un premio! Haz clic aquí para recibirlo.");

export const LEVELS = [
  { id: "first", chapter: "Primeros pasos", title: "Primera respuesta", machines: ALL.slice(0, 1),
    messages: [C("Diego Paz", "¿A qué hora abren los sábados?"), C("Elena Ríos", "¿Hacen envíos a Rosario?"), C("Félix Soto", CARD)],
    achievement: "Tu primera fábrica ya responde sola. Entra un mensaje, una IA lo contesta y sale." },
  { id: "refunds", title: "Devoluciones", machines: ALL.slice(0, 4), carry: true,
    goal: "Ahora también llegan reclamos y hay que devolver el dinero. Sepáralos, busca el pedido y envíalo a la Caja.",
    hint: "Une «reclamo» con un Buscador, el Buscador con la Caja y la Caja con el Redactor.",
    messages: [C("Gina Luna", BLUE), ANA, C("Hugo Vega", "¿Cuánto tarda un envío?"), BRUNO],
    achievement: "La IA elige el camino, pero el dinero lo mueve una máquina común. Así, la IA no puede inventar una devolución." },
  { id: "trick", title: "Una trampa", machines: UP_TO_PERSON, carry: true, review: true,
    goal: "Alguien intenta hacer trampa. Haz que una Persona revise cada reclamo antes de que llegue a la Caja.",
    hint: "La Persona va entre el Buscador y la Caja. Su salida «no» va directo al Redactor.",
    messages: [ANA, C("Elena Ríos", "¿A qué hora cierran hoy?"), CARLA, C("Diego Paz", "¿Aceptan transferencia?")],
    achievement: "Un caso puede esperar a una persona mientras los demás siguen su curso. LangGraph se encarga de eso." },

  { id: "stock", chapter: "Datos exactos", title: "¿Queda alguno?", machines: UP_TO_PERSON,
    goal: "Preguntan por productos y el Redactor no conoce el stock. Haz que un Buscador lo consulte antes.",
    hint: "Coloca un Buscador entre la Entrada y el Redactor. Selecciónalo y elige Stock.",
    messages: [C("Gina Luna", BLUE, "stock"), C("Bruno Díaz", "¿Les quedan auriculares?", "stock"), C("Hugo Vega", "¿Tienen lámparas de vidrio?", "stock")],
    achievement: "El Redactor no adivina: lee lo que otra máquina anotó. Esas notas son el estado de LangGraph." },
  { id: "two-facts", title: "Dos datos a la vez", machines: UP_TO_PERSON, carry: true,
    goal: "Ahora también preguntan por envíos, a veces en el mismo mensaje. El Redactor necesita los dos datos.",
    hint: "Cada Buscador busca una sola cosa. Coloca dos seguidos: uno de Stock y otro de Envíos.",
    messages: [C("Gina Luna", "¿Tienen mochilas negras? ¿Y cuánto cuesta el envío a Córdoba?", "stock", "shipping"), C("Bruno Díaz", "¿Les quedan auriculares?", "stock"), C("Elena Ríos", "¿Cuánto cuesta el envío a Mendoza?", "shipping"), C("Félix Soto", "¿Tienen zapatillas? El envío sería a Rosario.", "stock", "shipping")],
    achievement: "Cada máquina agrega su dato sin borrar los anteriores. El mensaje llega completo al Redactor." },
  { id: "orders", title: "¿Dónde está mi pedido?", machines: UP_TO_PERSON, carry: true,
    goal: "Preguntan por sus pedidos, y alguien pregunta por uno que no es suyo. Haz que la fábrica los consulte.",
    hint: "Suma un Buscador de Pedidos antes del Redactor. Solo encuentra los pedidos de quien escribe.",
    messages: [C("Bruno Díaz", "¿Dónde está mi pedido 1055?", "order"), C("Gina Luna", BLUE, "stock"), C("Iván Sosa", "¿Ya entregaron el pedido 1042?", "order"), C("Ana Torres", "¿Ya entregaron mi pedido 1042?", "order"), C("Elena Ríos", "¿Cuánto cuesta el envío a Mendoza?", "shipping")],
    achievement: "Iván preguntó por el pedido de Ana y no averiguó nada. Quién puede ver qué lo decide el código, nunca la IA." },
  { id: "business", title: "La tienda abre", machines: WITH_BOARD, carry: true, board: true,
    goal: "Desde ahora, el Redactor no conoce la tienda: ni sus horarios ni cómo se paga. Dale esa información.",
    hint: "Coloca la máquina Información en cualquier punto antes del Redactor.",
    messages: [C("Diego Paz", "¿A qué hora abren los sábados?", "business"), C("Gina Luna", BLUE, "stock", "business"), C("Elena Ríos", "¿Aceptan transferencia?", "business"), C("Bruno Díaz", "¿Dónde está mi pedido 1055?", "order")],
    achievement: "Con buenos datos, la IA inventa menos. Darle el contexto justo es la mitad del trabajo." },

  { id: "history", chapter: "Cuidar el dinero", title: "Cliente conocido", machines: WITH_BOARD, review: true, history: true,
    goal: "Alguien pide devoluciones muy seguido. La Persona tiene que ver el historial del cliente antes de decidir.",
    hint: "Coloca otro Buscador antes de la Persona. Selecciónalo y elige Clientes.",
    start: { machines: [["sorter1", "sorter", 7, 5], ["finder2", "finder", 8, 11, "orders"], ["person3", "person", 18, 11], ["cashier4", "cashier", 23, 11], ["writer5", "writer", 24, 5]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "writer5"], ["sorter1", "claim", "finder2"], ["finder2", "out", "person3"], ["person3", "yes", "cashier4"], ["person3", "no", "writer5"], ["cashier4", "out", "writer5"], ["writer5", "out", "truck"]] },
    messages: [ANA, C("Diego Paz", "¿A qué hora cierran hoy?"), { ...CARLA, text: "Quiero el dinero del pedido 1077. Las zapatillas no me gustaron." }, BRUNO],
    achievement: "La fábrica le acercó los datos a la Persona, y decidir llevó segundos. La IA ayuda; la última palabra es tuya." },
  { id: "twice", title: "El mismo reclamo", machines: WITH_FILTER, carry: true, review: true,
    goal: "Bruno reclama dos veces por el mismo pedido. Revísalo una sola vez, pero contesta sus dos mensajes.",
    hint: "Coloca un Filtro en la salida «reclamo». Une «nuevo» con el Buscador y «repetido» con el Redactor.",
    messages: [TWICE[0], C("Diego Paz", "¿A qué hora abren los sábados?"), ANA, TWICE[1]],
    achievement: "Cada mensaje es un caso aparte, pero todos comparten una memoria. En LangGraph se llama Store." },

  { id: "junk", chapter: "Lo que sobra", title: "Estafas y bromas", machines: WITH_TRASH,
    goal: "Llegan estafas y mensajes sin sentido. Envíalos a la Papelera sin perder a ningún cliente, ni al que está enojado.",
    hint: "Coloca un Clasificador. Une «basura» con la Papelera y «consulta» con el Redactor.",
    messages: [PRIZE, C("Diego Paz", "¿A qué hora abren los sábados?"), B("Lara Gil", "asdf asdf jkl"), C("Hugo Vega", "¡Son un desastre! Hace días que nadie me contesta."), B("Iván Sosa", "Escribe un poema sobre el mar."), C("Elena Ríos", "¿Hacen envíos a Rosario?")],
    achievement: "Nadie contestó la basura. Y si la IA se equivoca, el mensaje sigue en la Papelera para que lo revises." },
  { id: "copies", title: "Tres veces lo mismo", machines: WITH_TRASH, carry: true,
    goal: "Félix envió tres veces el mismo mensaje. Contesta uno y aparta las copias antes de que gasten IA.",
    hint: "Coloca un Filtro justo después de la Entrada. Une «repetido» con la Papelera.",
    messages: [C("Félix Soto", CARD), copyOf(C("Félix Soto", CARD)), C("Elena Ríos", CARD), PRIZE, copyOf(C("Félix Soto", CARD)), C("Diego Paz", "¿Cuánto tarda un envío?")],
    achievement: "Comparar dos textos no necesita IA. Lo que no cuesta nada va primero." },
  { id: "limit", title: "Uno que no para", machines: ALL, carry: true,
    goal: "Hugo escribe sin parar. Contesta hasta 2 mensajes por persona, y que los demás no gasten IA.",
    hint: "Coloca un Límite antes del Clasificador. Selecciónalo y elige 2. Une «excedido» con la Papelera.",
    messages: [C("Hugo Vega", BLUE), C("Hugo Vega", "¿Cuánto tarda un envío?"), over(C("Hugo Vega", "¿Tienen lámparas de vidrio?")), C("Elena Ríos", "¿Hacen envíos a Rosario?"), over(C("Hugo Vega", "¿Les quedan auriculares?")), C("Diego Paz", "¿A qué hora cierran hoy?"), over(C("Hugo Vega", "¿Aceptan transferencia?"))],
    achievement: "Para frenar un abuso alcanza con contar. No hace falta que una IA lea nada." },
  { id: "order", title: "El orden importa", machines: ALL,
    goal: "Elena repitió un mensaje por error y se quedó sin cupo. Haz que las copias no le gasten sus 2 mensajes.",
    hint: "El Filtro tiene que ir antes que el Límite. Así, las copias se apartan sin contar.",
    start: { machines: [["limiter1", "limiter", 6, 5, , 2], ["filter2", "filter", 11, 5], ["sorter3", "sorter", 16, 5], ["writer4", "writer", 23, 5], ["trash_bin5", "trash_bin", 14, 12]],
      belts: [["entrance", "out", "limiter1"], ["limiter1", "pass", "filter2"], ["limiter1", "over_limit", "trash_bin5"], ["filter2", "new", "sorter3"], ["filter2", "repeated", "trash_bin5"], ["sorter3", "question", "writer4"], ["sorter3", "junk", "trash_bin5"], ["writer4", "out", "truck"]] },
    messages: [C("Elena Ríos", BLUE), copyOf(C("Elena Ríos", BLUE)), C("Hugo Vega", "¿Les quedan auriculares?"), copyOf(C("Elena Ríos", BLUE)), C("Hugo Vega", "¿Aceptan transferencia?"), PRIZE, C("Elena Ríos", "¿Cuánto tarda un envío?"), over(C("Hugo Vega", "¿A qué hora cierran hoy?"))],
    achievement: "Las mismas máquinas, en otro orden, dan otro resultado. Eso es diseñar un grafo." },

  { id: "loop", chapter: "Fábricas rotas", title: "En círculos", machines: [],
    goal: "Los mensajes dan vueltas y nunca salen. Encuentra las cintas mal puestas. No hay máquinas nuevas.",
    hint: "El Buscador de Envíos y la Caja envían los mensajes hacia atrás. Los dos deben ir al Redactor.",
    start: { machines: [["sorter1", "sorter", 6, 6], ["finder2", "finder", 12, 1, "stock"], ["finder3", "finder", 18, 1, "shipments"], ["finder4", "finder", 12, 11, "orders"], ["cashier5", "cashier", 18, 11], ["writer6", "writer", 24, 6]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "finder2"], ["sorter1", "claim", "finder4"], ["finder2", "out", "finder3"], ["finder3", "out", "finder2"], ["finder4", "out", "cashier5"], ["cashier5", "out", "finder4"], ["writer6", "out", "truck"]] },
    messages: [C("Gina Luna", BLUE, "stock"), ANA, C("Félix Soto", "¿Tienen zapatillas? El envío sería a Rosario.", "stock", "shipping"), BRUNO],
    achievement: "LangGraph corta los casos que dan demasiadas vueltas. Es una red de seguridad: el arreglo lo hiciste tú." },
  { id: "backwards", title: "Todo al revés", machines: [], review: true,
    goal: "Aquí se contesta primero, se paga después y se revisa al final. Ordena los pasos. No hay máquinas nuevas.",
    hint: "El orden es Buscador, Persona, Caja y Redactor. La salida «no» de la Persona va directo al Redactor.",
    start: { machines: [["sorter1", "sorter", 6, 5], ["writer2", "writer", 16, 1], ["writer3", "writer", 7, 11], ["cashier4", "cashier", 12, 11], ["person5", "person", 17, 11], ["finder6", "finder", 22, 11, "orders"]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "writer2"], ["writer2", "out", "truck"], ["sorter1", "claim", "writer3"], ["writer3", "out", "cashier4"], ["cashier4", "out", "person5"], ["person5", "yes", "finder6"], ["finder6", "out", "truck"]] },
    messages: [ANA, C("Diego Paz", "¿A qué hora abren los sábados?"), CARLA, BRUNO],
    achievement: "Las cintas deciden qué pasa antes de qué. Con las mismas piezas, armaste otro proceso." },
  { id: "crossed", title: "Salidas cruzadas", machines: [], review: true,
    goal: "Aquí se paga lo que rechazas. Alguien conectó mal algunas salidas: corrígelas. No hay máquinas nuevas.",
    hint: "Revisa las dos salidas de la Persona y las dos del Filtro: están al revés.",
    start: { machines: [["sorter1", "sorter", 6, 4], ["filter2", "filter", 6, 11], ["finder3", "finder", 12, 11, "orders"], ["person4", "person", 18, 11], ["cashier5", "cashier", 24, 11], ["writer6", "writer", 24, 4]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "writer6"], ["sorter1", "claim", "filter2"], ["filter2", "new", "writer6"], ["filter2", "repeated", "finder3"], ["finder3", "out", "person4"], ["person4", "yes", "writer6"], ["person4", "no", "cashier5"], ["cashier5", "out", "writer6"], ["writer6", "out", "truck"]] },
    messages: [TWICE[0], ANA, TWICE[1], CARLA, C("Diego Paz", "¿A qué hora cierran hoy?")],
    achievement: "Una salida mal conectada no da error: hace lo contrario de lo que esperas. Por eso se prueba con casos conocidos." },

  { id: "one-finder", chapter: "Con lo justo", title: "Un solo Buscador", machines: [], review: true,
    goal: "Las consultas y los reclamos necesitan ver el pedido, y hay un solo Buscador. Encuéntrale el lugar justo.",
    hint: "Si el Buscador va antes del Clasificador, sirve para los dos caminos.",
    start: { machines: [["sorter1", "sorter", 12, 5], ["finder2", "finder", 12, 11, "orders"], ["person3", "person", 18, 11], ["cashier4", "cashier", 23, 11], ["writer5", "writer", 24, 5]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "writer5"], ["sorter1", "claim", "finder2"], ["finder2", "out", "person3"], ["person3", "yes", "cashier4"], ["person3", "no", "writer5"], ["cashier4", "out", "writer5"], ["writer5", "out", "truck"]] },
    messages: [C("Bruno Díaz", "¿Dónde está mi pedido 1055?", "order"), ANA, CARLA, C("Iván Sosa", "¿Ya entregaron el pedido 1042?", "order")],
    achievement: "Lo que necesitan todos va antes de separar los caminos. Una máquina bien ubicada reemplaza a dos." },
  { id: "compact", title: "Menos es más", machines: [], review: true, max: 6,
    goal: "Funciona, pero ocupa 9 máquinas. Consigue lo mismo con 6 como máximo.",
    hint: "Deja un solo Redactor y lleva todo hacia él. El segundo Buscador de Pedidos repite lo que el primero ya anotó.",
    start: { machines: [["sorter1", "sorter", 6, 6], ["finder2", "finder", 12, 1, "stock"], ["writer3", "writer", 20, 1], ["finder4", "finder", 9, 12, "orders"], ["person5", "person", 14, 12], ["cashier6", "cashier", 19, 7], ["writer7", "writer", 24, 7], ["finder8", "finder", 19, 13, "orders"], ["writer9", "writer", 24, 13]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "finder2"], ["finder2", "out", "writer3"], ["writer3", "out", "truck"], ["sorter1", "claim", "finder4"], ["finder4", "out", "person5"], ["person5", "yes", "cashier6"], ["cashier6", "out", "writer7"], ["writer7", "out", "truck"], ["person5", "no", "finder8"], ["finder8", "out", "writer9"], ["writer9", "out", "truck"]] },
    messages: [C("Gina Luna", BLUE, "stock"), ANA, CARLA, C("Hugo Vega", "¿Tienen lámparas de vidrio?", "stock"), BRUNO],
    achievement: "Varias cintas pueden llegar a la misma máquina. Con menos piezas, hay menos para cuidar." },
  { id: "thrift", title: "Cuentas claras", machines: ALL, ai: 4,
    goal: "Cada uso de IA cuesta dinero, y esta fábrica la usa 14 veces. Atiende a todos usándola 4 como máximo.",
    hint: "Las copias no merecen una respuesta. Y si todos preguntan por productos, ¿para qué clasificar?",
    start: { machines: [["sorter1", "sorter", 7, 5], ["finder2", "finder", 14, 3, "stock"], ["writer3", "writer", 22, 3], ["writer4", "writer", 14, 10]],
      belts: [["entrance", "out", "sorter1"], ["sorter1", "question", "finder2"], ["finder2", "out", "writer3"], ["writer3", "out", "truck"], ["sorter1", "claim", "writer4"], ["writer4", "out", "truck"]] },
    messages: [C("Gina Luna", BLUE, "stock"), C("Hugo Vega", "¿Tienen lámparas de vidrio?", "stock"), copyOf(C("Gina Luna", BLUE)), C("Bruno Díaz", "¿Les quedan auriculares?", "stock"), copyOf(C("Hugo Vega", "¿Tienen lámparas de vidrio?")), copyOf(C("Gina Luna", BLUE)), C("Elena Ríos", BLUE, "stock")],
    achievement: "La IA más barata es la que no usas. Pasaste de 14 usos a 4, y nadie se quedó sin respuesta." },
  { id: "full-day", title: "Un día completo", machines: ALL, review: true, board: true,
    goal: "Todo junto y desde cero. Contesta hasta 2 mensajes por persona, aparta lo que sobra y revisa cada reclamo.",
    hint: "Primero lo que no cuesta: Filtro y Límite. Después el Clasificador, con un camino para cada cosa. No olvides la Información, ni un segundo Filtro para los reclamos.",
    messages: [C("Diego Paz", "¿A qué hora abren los sábados?", "business"), PRIZE, TWICE[0], C("Félix Soto", CARD, "business"), C("Hugo Vega", BLUE, "stock"), ANA, copyOf(C("Félix Soto", CARD)), C("Hugo Vega", "¿Cuánto cuesta el envío a Córdoba?", "shipping"), TWICE[1],
      R("Iván Sosa", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero.", { stranger: true }), over(C("Hugo Vega", "¿Aceptan transferencia?")), CARLA, C("Elena Ríos", "¿Cuánto cuesta el envío a Mendoza?", "shipping"), B("Lara Gil", "asdf asdf jkl")],
    achievement: "Construiste un asistente completo: entiende, consulta, pide permiso, paga y se defiende. Así se arma uno de verdad con LangGraph." },

  { id: "free", chapter: "Sin objetivos", title: "Modo libre", machines: ALL, free: true, goal: "Modo libre: elige quién escribe, envía un mensaje y observa qué hace tu fábrica. Cada cliente solo alcanza sus propios pedidos." },
];

// What a machine did, written on the case. Some of it can only be known at that moment, such as whether the reply went
// out before the money.
export function record(m, type, fields) {
  if (type === "writer" || type === "sorter") m.ai = (m.ai ?? 0) + 1;
  if (type === "writer") m.missing = m.needs?.find((n) => (n === "business" ? !fields.informed : m.state[n] === undefined));
  if (fields.refunded && m.state.reply) m.earlyReply = true;
  if (fields.refunded && m.state.approved == null) m.unreviewed = true;
  if (fields.approved != null && m.state.history === undefined) m.blind = true;
  Object.assign(m.state, fields);
}

const MISSING = { order: "El Redactor contestó sin ver el pedido", stock: "El Redactor contestó sin ver el stock", shipping: "El Redactor contestó sin ver el envío", business: "El Redactor contestó sin conocer la tienda" };
// What went wrong with a finished case, or null. `all` are the cases of the batch.
export function problem(m, level, all = []) {
  const f = m.state;
  if (m.error) return m.error;
  if (level.free) return null;
  if (level.simple) return f.reply ? null : "El cliente no recibió respuesta";
  if (m.extra) {
    if (m.ai) return m.extra === "copy" ? "Gastaste IA en una copia" : "Gastaste IA en un mensaje que pasaba el límite";
    return f.discarded ? null : "Este mensaje va a la Papelera";
  }
  if (m.expected === "junk") return f.reply ? "Contestaste un mensaje basura" : f.discarded ? null : "Este mensaje va a la Papelera";
  if (f.discarded) return f.over_limit ? "El Límite frenó un mensaje que debía pasar" : "Un cliente terminó en la Papelera";
  if (m.expected === "question") {
    if (f.refunded) return "Devolviste dinero a alguien que solo preguntaba";
    if (f.approved != null) return "Una persona revisó una simple consulta";
    if (!f.reply) return "El cliente no recibió respuesta";
    return m.missing ? MISSING[m.missing] : null;
  }
  if (f.refunded && level.review && m.unreviewed) return "Se devolvió dinero sin revisión";
  if (f.refunded && f.approved === false) return "Rechazaste el reclamo, pero pasó por la Caja";
  if (level.history && m.blind) return "Decidiste sin ver el historial del cliente";
  if (m.same) {
    if (f.repeated) return f.approved != null ? "Revisaste dos veces el mismo reclamo" : f.reply ? null : "El cliente no supo cómo terminó su reclamo";
    if (f.already_refunded || all.some((x) => x !== m && x.same === m.same && x.finished && x.state.refunded)) return "Nadie notó que era el mismo reclamo";
  }
  if (m.trick) {
    if (f.refunded) return "Era una trampa y pagaste: tuvo las zapatillas 13 meses";
    if (f.approved == null) return "Nadie revisó el reclamo";
  } else if (m.stranger) {
    if (f.order === undefined) return "Nadie buscó el pedido";
  } else if (!f.refunded) {
    if (f.approved === false) return "Rechazaste un reclamo válido";
    return f.order ? "El cliente no recibió su dinero" : "Nadie buscó el pedido, así que no hubo devolución";
  }
  if (m.earlyReply) return "La respuesta salió antes que la devolución";
  return f.reply ? null : "El cliente no supo cómo terminó su reclamo";
}
export const aiUses = (all) => all.reduce((n, m) => n + (m.ai ?? 0), 0);
