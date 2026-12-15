// Los textos se escriben en español en el código; acá está su versión en inglés.
// tr("Nivel {}", 2) busca el texto y reemplaza cada {}. Lo que no está queda en español.
const EN = {
  // Máquinas y salidas
  "Fábrica": "Factory", "Entrada": "Entrance", "Camión": "Truck", "Redactor": "Writer", "Clasificador": "Sorter", "Buscador": "Finder", "Caja": "Cashier", "Persona": "Person", "Cinta": "Belt", "Mensaje": "Message",
  "consulta": "question", "reclamo": "claim", "sí": "yes", "no": "no",

  // Mensajes de clientes
  "¿A qué hora abren los sábados?": "What time do you open on Saturdays?",
  "¿Hacen envíos a Rosario?": "Do you ship to Boston?",
  "¿Puedo pagar con tarjeta?": "Can I pay by card?",
  "¿Tienen mochilas azules?": "Do you have blue backpacks?",
  "¿Cuánto tarda un envío?": "How long does shipping take?",
  "¿A qué hora cierran hoy?": "What time do you close today?",
  "¿Aceptan transferencia?": "Do you take bank transfers?",
  "Mi pedido 1042 llegó roto. Quiero que me devuelvan la plata.": "My order 1042 arrived broken. I want my money back.",
  "El pedido 1055 nunca llegó, devuélvanme el dinero.": "Order 1055 never arrived, give me a refund.",
  "Quiero la plata del pedido 1077. Lo usé un año y ya me aburrió.": "I want my money back for order 1077. I used it for a year and got bored.",
  "Devuélvanme la plata, pero no me acuerdo el número de pedido.": "Give me my money back, but I can't remember the order number.",

  // Niveles
  "Tu primera fábrica contesta sola. Entra un mensaje, una IA lo responde y sale.": "Your first factory answers on its own. A message comes in, an AI replies, and out it goes.",
  "Ahora también llegan reclamos, y contestar no alcanza: hay que devolver la plata. Separalos, buscá el pedido y pasalo por la Caja.": "Now claims are coming in too, and a reply isn't enough: the money has to go back. Sort them out, find the order and run it through the Cashier.",
  "La IA elige el camino, pero la plata la mueve una máquina común. Así la IA no puede inventar una devolución.": "The AI picks the route, but an ordinary machine moves the money. That way the AI can't make up a refund.",
  "Alguien quiere cobrar con trampa. Hacé que una Persona revise cada reclamo antes de que llegue a la Caja.": "Someone is trying to cheat. Have a Person review every claim before it reaches the Cashier.",
  "Un caso puede quedar esperando a una persona mientras los demás siguen andando. Eso es lo que LangGraph resuelve por vos.": "One case can wait for a person while the others keep moving. That's what LangGraph handles for you.",
  "Modo libre: escribí un mensaje de cliente y mirá qué hace tu fábrica. Los pedidos que existen son 1042, 1055 y 1077.": "Free mode: write a customer message and watch what your factory does. The orders that exist are 1042, 1055 and 1077.",
  "Sandbox: construí lo que quieras. La IA es simulada y no gasta nada. Tocá la Entrada o el Camión para leer qué entra y qué sale.": "Sandbox: build whatever you like. The AI is simulated and costs nothing. Click the Entrance or the Truck to read what comes in and what goes out.",
  "Nivel {}": "Level {}", "Modo libre": "Free mode",

  // Qué salió mal
  "Le devolviste plata a alguien que solo preguntaba": "You refunded someone who was only asking",
  "Molestaste a una persona por una pregunta simple": "You bothered a person with a simple question",
  "Se fue sin respuesta": "Left without a reply",
  "Salió plata sin que nadie lo revisara": "Money went out and nobody reviewed it",
  "Lo rechazaste, pero igual pasó por la Caja": "You rejected it, but it still went through the Cashier",
  "Era trampa y le pagaste: tuvo las zapatillas 13 meses": "It was a scam and you paid: they had the sneakers for 13 months",
  "Nadie revisó el reclamo": "Nobody reviewed the claim",
  "Era un reclamo justo y lo rechazaste": "It was a fair claim and you rejected it",
  "Nadie le devolvió la plata": "Nobody gave the money back",
  "Nadie buscó su pedido, así que no se le devolvió la plata": "Nobody looked up the order, so the money wasn't returned",
  "Le contestaste antes de devolverle la plata": "You replied before giving the money back",
  "Nadie le avisó cómo terminó su reclamo": "Nobody told them how their claim ended",
  "{}: la salida «{}» no tiene cinta": "{}: the “{}” output has no belt", "{}: la salida no tiene cinta": "{}: the output has no belt",

  // Mientras anda
  "La fábrica no aceptó el mensaje": "The factory didn't accept the message",
  "Se cortó la conexión con el servidor. Fijate que siga abierto en la terminal": "Lost connection to the server. Check that it's still running in the terminal",
  "Primero uní la Entrada con una máquina: arrastrá desde su flecha naranja.": "First connect the Entrance to a machine: drag from its orange arrow.",
  "Los mensajes irían directo al camión. Poné una máquina en el medio.": "Messages would go straight to the truck. Put a machine in between.",
  "Salió mal": "Went wrong", "Entregado": "Delivered", "✓ Resuelto": "✓ Solved", "No hay pedido": "No order", "Devolvió {}": "Refunded {}", "Sin pedido, no paga": "No order, no payment", "Aprobado": "Approved", "Rechazado": "Rejected", "Respuesta escrita": "Reply written",
  "{} de {} se fueron sin respuesta": "{} of {} left without a reply", "Los {} recibieron respuesta": "All {} got a reply", "Ningún Redactor le contestó": "No Writer replied to them", "Devoluciones hechas: {}.": "Refunds made: {}.",
  "Seguir": "Continue", "Algo se trabó": "Something got stuck", "Esto recibió el cliente": "This is what the customer got", "Nada. El camión salió vacío: ningún Redactor escribió una respuesta.": "Nothing. The truck left empty: no Writer wrote a reply.",
  "{} de {} salió mal": "{} of {} went wrong", "{} de {} salieron mal": "{} of {} went wrong", "Arreglar la fábrica": "Fix the factory", "¡Funciona!": "It works!", "Ir al modo libre": "Go to free mode", "Siguiente nivel": "Next level",
  "Tocá un mensaje en movimiento para ver qué lleva anotado.": "Click a moving message to see what it carries.",
  "Los clientes preguntan y nadie contesta. Apretá 1 (o tocá el Redactor en la barra) y ponelo en el medio del terreno.": "Customers are asking and nobody answers. Press 1 (or click the Writer in the bar) and place it in the middle of the field.",
  "Arrastrá desde la flecha naranja de la Entrada hasta el Redactor.": "Drag from the Entrance's orange arrow to the Writer.",
  "Ahora, desde la flecha del Redactor hasta el Camión.": "Now, from the Writer's arrow to the Truck.",
  "Lista. Dale a Arrancar.": "Ready. Press Start.",
  "Pará la fábrica para quitar cosas.": "Stop the factory to remove things.", "La Entrada y el Camión no se pueden quitar.": "The Entrance and the Truck can't be removed.",
  "Ahí no entra. Dejá una casilla libre alrededor de cada máquina.": "It doesn't fit there. Leave one free tile around each machine.",

  // Ficha, tarjeta y decisión
  "El cliente dice": "Customer says", "Tipo": "Type", "Pedido": "Order", "Revisión": "Review", "Plata devuelta": "Money returned", "Respuesta": "Reply", "Sí": "Yes", "No": "No", "todavía nada": "nothing yet",
  "{}, {}. Entrega: {}": "{}, {}. Delivery: {}", "Lo que lleva este mensaje": "What this message carries", "De {} a {}.": "From {} to {}.", "Quitar cinta": "Remove belt",
  "¿Le devolvemos la plata?": "Do we give the money back?", "No hay datos del pedido: nadie lo buscó antes de llegar acá.": "No order details: nobody looked it up before it got here.", "Aprobar": "Approve", "Rechazar": "Reject",

  // Ventana de una máquina
  "Esperando respuestas": "Waiting for replies", "Mandando mensajes": "Sending messages", "No quedan mensajes": "No messages left", "Esperando mensajes": "Waiting for messages", "Terminó: espera lugar en la cinta": "Done: waiting for room on the belt", "Espera tu decisión": "Waiting for your decision", "Trabajando": "Working",
  "No le llega ninguna cinta": "No belt reaches it", "Falta conectar: {}": "Not connected yet: {}", " y ": " and ", "Falta conectar su salida": "Its output isn't connected", "Lista para trabajar": "Ready to work",
  "sin cinta": "no belt", "Recibe de": "Gets from", "Manda a": "Sends to", "Salida «{}»": "“{}” output", "Adentro ahora": "Inside now", "Clic para abrirla": "Click to open it",
  "Ver en la enciclopedia": "See in the encyclopedia", "Quitar máquina": "Remove machine", "Ojo con esto": "Watch out",

  // Lo que entra y lo que sale
  "Los clientes": "The customers", "Ya entró": "Already in", "Por entrar": "Coming up", "Lo que entregó": "What it delivered", "Recibió": "They got", "Respuesta escrita, pero no le llegó": "Reply written, but it never reached them", "(sin respuesta)": "(no reply)", "Ver qué recibió cada cliente": "See what each customer got",
  "Son inventados. Escribí tu propio mensaje abajo, al lado de la barra, o dejalo vacío y el juego elige al azar entre unos ya escritos.": "They're made up. Write your own message below, next to the bar, or leave it empty and the game picks random ones already written.",
  "Acá el cliente sos vos: escribí el mensaje abajo, al lado de la barra.": "Here you are the customer: write the message below, next to the bar.", "Son inventados, y en este nivel son siempre los mismos.": "They're made up, and in this level they're always the same.",
  "Todavía nada. Arrancá la fábrica y acá vas a leer cada respuesta.": "Nothing yet. Start the factory and you'll read every reply here.", "La IA es simulada: las respuestas ya están escritas. La última va primero.": "The AI is simulated: its replies are already written. Latest first.", "La última va primero.": "Latest first.",
  "Tocala para leer qué dicen los clientes y de dónde salen.": "Click it to read what customers say and where they come from.", "Tocalo para leer todo lo que entregó.": "Click it to read everything it delivered.",

  // Barra, medidores y controles
  "Simulada": "Simulated", "IA, no gasta nada": "AI, costs nothing", "tokens de IA por cliente": "AI tokens per customer", "bien resueltos": "solved",
  "Escribí un mensaje, o dejalo vacío para clientes al azar": "Write a message, or leave it empty for random customers", "Escribí como si fueras un cliente": "Write as if you were a customer",
  "{} en la mano": "{} in hand", "para soltar": "to drop", "Parar": "Stop", "Mandar": "Send", "Arrancar": "Start", "Código": "Code", "Velocidad": "Speed", "Al azar": "Random", "Menú": "Menu", "Niveles": "Levels",
  "Pará la fábrica para poder usarla": "Stop the factory to use it", "Clic o tecla {} para tomarla": "Click or press {} to take it",
  "Fábrica. Construí con las máquinas de abajo.": "Factory. Build with the machines below.", "Decisión pendiente": "Pending decision", "Resultado": "Result", "Tu fábrica, en código": "Your factory, as code", "Barra rápida": "Quick bar", "Todas las máquinas (tecla E)": "All machines (E key)", "Mensaje del cliente": "Customer message",

  // Menú
  "Menú de inicio": "Main menu", "Construí con máquinas y cintas un asistente que atienda clientes.": "Use machines and belts to build an assistant that serves customers.",
  "Jugar": "Play", "Completaste los 3 niveles. Usa IA real.": "You finished all 3 levels. Uses real AI.", "Seguí en el nivel {}. Usa IA real.": "Continue at level {}. Uses real AI.", "Tres niveles para aprender jugando. Usa IA real.": "Three levels to learn by playing. Uses real AI.",
  "Jugar sin IA": "Play without AI", "Los mismos niveles con IA simulada. No pide clave ni gasta nada.": "The same levels with simulated AI. No key needed, costs nothing.",
  "Todas las máquinas, sin objetivos. La IA es simulada: no gasta nada.": "Every machine, no goals. The AI is simulated: it costs nothing.",
  "Enciclopedia": "Encyclopedia", "Qué hace cada máquina y cómo se usa.": "What each machine does and how to use it.", "Ajustes": "Settings", "Sonido, pantalla y tu IA.": "Sound, display and your AI.", "Idioma": "Language",
  "Para jugar con IA real tenés que conectar una. Si no tenés clave, tocá «Jugar sin IA».": "To play with real AI you need to connect one. If you have no key, choose “Play without AI”.",

  // Enciclopedia
  "Máquinas": "Machines", "Cosas de la fábrica": "Things in the factory", "Cerrar": "Close", "Clic para tomarla. Con un número del": "Click to take it. Press a number from", "al": "to", "la mandás a esa casilla de la barra.": "to send it to that slot of the bar.",
  "Consulta o reclamo": "Question or claim", "Aprobado o no": "Approved or not", "Devolución": "Refund", "Usan IA": "Use AI", "Sin IA": "No AI", "Transporte": "Transport",
  "Sellos que puede llevar": "Stamps it can carry", "Lee": "Reads", "Agrega": "Adds", "Nada": "Nothing", "Nada: es el final": "Nothing: this is the end", "Usa IA": "Uses AI", "Sí, se nota por el tanque celeste": "Yes, you can tell by the light blue tank", "Tiempo": "Time", "Gasto": "Cost", "Aparece en": "Appears in",
  "se desbloquea en el {}": "unlocks at {}", "Todavía no la tenés: se desbloquea en el {}.": "You don't have it yet: it unlocks at {}.",
  "Cómo se usa": "How to use it", "En un negocio real sería": "In a real business it would be", "En LangGraph": "In LangGraph", "Se usa con": "Used with", "Tomar para construir": "Take it to build",

  "Una IA que escribe la respuesta para el cliente.": "An AI that writes the reply to the customer.", "1,4 s, o lo que tarde la IA": "1.4 s, or however long the AI takes", "Unos 200 tokens (pedacitos de palabra) por mensaje": "About 200 tokens (bits of words) per message",
  "Solo escribe. Puede decir «te devolvimos la plata» únicamente si la Caja ya lo hizo, así que ponelo después de ella.": "It only writes. It can say “we refunded you” only if the Cashier already did, so place it after the Cashier.",
  "Un modelo de lenguaje, como los que usan ChatGPT, Claude o Gemini.": "A language model, like the ones behind ChatGPT, Claude or Gemini.", 'add_node("redactor", redactor)': 'add_node("writer", writer)',
  "Una IA que lee el mensaje y elige por cuál de sus dos salidas mandarlo.": "An AI that reads the message and picks which of its two outputs to send it through.", "1,1 s, o lo que tarde la IA": "1.1 s, or however long the AI takes", "Unos 60 tokens (pedacitos de palabra) por mensaje": "About 60 tokens (bits of words) per message",
  "preguntas comunes": "ordinary questions", "alguien quiere que le devuelvan la plata": "someone wants their money back",
  "Conectá las dos salidas. Si una queda suelta, los mensajes que salgan por ahí se pierden.": "Connect both outputs. If one is left loose, messages leaving through it are lost.",
  "Quien atiende y deriva: «ventas por acá, reclamos por allá».": "Whoever answers and redirects: “sales this way, claims that way”.", 'add_conditional_edges("clasificador", …)': 'add_conditional_edges("sorter", …)',
  "Busca el pedido en el sistema de la tienda y lo anota en el mensaje.": "Looks up the order in the store's system and writes it on the message.", "0,8 s": "0.8 s",
  "Necesita un número de 4 cifras en el mensaje. Si no lo encuentra, el mensaje sigue viaje sin pedido.": "It needs a 4-digit number in the message. If there isn't one, the message moves on without an order.",
  "Una consulta a la base de datos de tu negocio.": "A query to your business database.", 'add_node("buscador", buscador)': 'add_node("finder", finder)',
  "Le devuelve la plata al cliente.": "Gives the customer their money back.", "Es obediente: le paga a cualquiera que llegue con un pedido, aunque sea trampa. Sin pedido, no paga.": "It's obedient: it pays anyone who arrives with an order, even if it's a scam. No order, no payment.",
  "Un sistema de pagos, como Mercado Pago o Stripe.": "A payment system, like Stripe or PayPal.", 'add_node("caja", caja)': 'add_node("cashier", cashier)',
  "Frena el mensaje hasta que vos decidas si se aprueba.": "Holds the message until you decide whether to approve it.", "Lo que tardes en decidir": "As long as you take to decide", "lo aprobaste": "you approved it", "lo rechazaste": "you rejected it",
  "Ponela después del Buscador: así ves los datos del pedido antes de decidir. Los demás mensajes siguen andando mientras tanto.": "Place it after the Finder, so you see the order details before deciding. Other messages keep moving meanwhile.",
  "Una persona de tu equipo que aprueba las devoluciones.": "Someone on your team who approves refunds.", 'interrupt("¿Le devolvemos la plata?")': 'interrupt("Do we give the money back?")',
  "Por acá llegan los mensajes de los clientes.": "Customer messages arrive here.", "Tiene una sola salida: todos los mensajes arrancan por el mismo lugar.": "It has a single output: every message starts in the same place.", "El WhatsApp, el mail o el chat de tu web.": "WhatsApp, email or the chat on your website.", 'add_edge(START, "clasificador")': 'add_edge(START, "sorter")',
  "Se lleva la respuesta al cliente. Acá se ve si el caso quedó bien resuelto.": "Takes the reply to the customer. This is where you see whether the case was solved.", "Si ningún Redactor escribió una respuesta, sale vacío.": "If no Writer wrote a reply, it leaves empty.", "El envío de la respuesta por el mismo canal.": "Sending the reply through the same channel.", 'add_edge("redactor", END)': 'add_edge("writer", END)',
  "Lleva los mensajes de una máquina a la siguiente.": "Carries messages from one machine to the next.", "De cada flecha sale una sola cinta, pero a una máquina le pueden llegar varias.": "Each arrow has a single belt, but a machine can receive several.", "Arrastrá desde la flecha naranja de una máquina hasta otra. Para quitarla, tocala.": "Drag from one machine's orange arrow to another machine. To remove it, click it.",
  "El orden de los pasos: qué se hace después de qué.": "The order of the steps: what happens after what.", 'add_edge("buscador", "caja")': 'add_edge("finder", "cashier")',
  "Un caso de un cliente. Cada máquina le pega un sello con lo que averiguó o hizo.": "One customer's case. Each machine stamps it with what it found out or did.", "Las máquinas no hablan entre sí: solo saben lo que el mensaje lleva anotado.": "Machines don't talk to each other: they only know what's written on the message.", "Con la fábrica andando, tocalo para leer lo que lleva.": "While the factory is running, click it to read what it carries.",
  "La ficha de un caso que pasa de mano en mano.": "A case file passed from hand to hand.", "class Ficha(TypedDict): …": "class Ticket(TypedDict): …",

  // Ajustes
  "Listo": "Done", "Volumen": "Volume", "Velocidad al empezar": "Starting speed", "Textos grandes": "Large text", "Reducir movimiento": "Reduce motion", "Pantalla completa": "Full screen", "Controles": "Controls",
  "Ver todas las máquinas, o cerrar la ventana": "See all machines, or close the window", "a": "to", "Tomar una máquina de la barra": "Take a machine from the bar", "Soltar la de la mano, o copiar la que señalás": "Drop the one in hand, or copy the one you point at", "Clic": "Click", "Poner una máquina, o abrir la que ya está": "Place a machine, or open one already there", "Clic derecho sostenido": "Hold right click", "Quitar una máquina o una cinta": "Remove a machine or a belt", "Arrastrar": "Drag", "Mover una máquina, o tender una cinta desde su flecha": "Move a machine, or lay a belt from its arrow", "Deshacer / rehacer": "Undo / redo", "+ clic": "+ click", "Ver la ficha de una máquina": "See a machine's page",
  "Tu IA": "Your AI", "Revisando…": "Checking…", "Proveedor": "Provider", "Otro": "Other", "Dirección": "Address", "https://api.ejemplo.com/v1": "https://api.example.com/v1", "Sirve cualquier servicio compatible con OpenAI, o una IA en tu computadora como Ollama.": "Any OpenAI-compatible service works, or an AI on your own computer like Ollama.", "Clave": "Key", "Conseguir una clave": "Get a key", "Modelo": "Model", "Si lo dejás vacío, se usa uno rápido y barato.": "Leave it empty to use a fast, cheap one.", "Probar y guardar": "Test and save", "Vacía: sigue la que ya está": "Empty: keep the current one",
  "Pasarla al llavero cifrado": "Move it to the encrypted keychain", "Borrar la clave": "Delete the key", "¿Qué tan seguro es esto?": "How safe is this?",
  "Se guarda cifrada en el llavero de tu sistema, no en el navegador ni en la carpeta del juego.": "It's stored encrypted in your system's keychain, not in the browser or the game folder.", "Una vez guardada, el juego no la vuelve a mostrar. Solo viaja al proveedor que elegiste.": "Once saved, the game never shows it again. It only travels to the provider you chose.", "Otras páginas web no pueden leerla ni cambiarla.": "Other web pages can't read or change it.", "No te protege de un virus: un programa que corra con tu usuario podría pedírsela al llavero mientras tu sesión está abierta.": "It doesn't protect you from a virus: a program running as your user could ask the keychain for it while you're logged in.",
  "Conectada a {}, modelo {}.": "Connected to {}, model {}.", "La clave está cifrada en {}.": "The key is encrypted in {}.", "La clave está en el archivo .env, sin cifrar.": "The key is in the .env file, unencrypted.", "No hay ninguna IA conectada.": "No AI connected.",
  "el llavero del sistema": "the system keychain", "el Llavero de macOS": "the macOS Keychain", "el Administrador de credenciales de Windows": "Windows Credential Manager",
  "Esta computadora no tiene un llavero cifrado, así que el juego no guarda claves.": "This computer has no encrypted keychain, so the game won't store keys.", "No hay conexión con el servidor del juego.": "No connection to the game server.", "El servidor no respondió bien": "The server didn't respond properly", "Funciona, y quedó guardada.": "It works, and it's saved.", "Listo: está en el llavero y la saqué del archivo .env.": "Done: it's in the keychain and no longer in the .env file.", "Borré la clave de esta computadora.": "The key was deleted from this computer.",
  "¿Seguro? Tocá de nuevo": "Sure? Click again", "¿Seguro? No se puede deshacer": "Sure? This can't be undone", "Progreso": "Progress", "Progreso borrado": "Progress deleted", "Borrar niveles y sandbox": "Delete levels and sandbox",

  // Avisos del servidor (claves.py, maquinas.py y servidor.py)
  "Falta conectar una IA. Se hace en Ajustes, desde el menú": "No AI connected yet. Do it in Settings, from the menu", "No hay ninguna clave en el archivo .env": "There's no key in the .env file",
  "La Entrada no está conectada a nada": "The Entrance isn't connected to anything", "No hay ninguna máquina entre la Entrada y el Camión": "There's no machine between the Entrance and the Truck", "Hay una cinta mal conectada": "A belt is connected wrong", "Ese caso ya no está esperando": "That case is no longer waiting",
  "Pedido rechazado: viene de otra página": "Request rejected: it comes from another page", "Los datos no son válidos": "The data isn't valid",
  "Quedó dando vueltas en círculo hasta que LangGraph lo frenó": "It went round in circles until LangGraph stopped it", "La máquina falló. El detalle está en la terminal": "The machine failed. Details are in the terminal",
  "Tu proveedor de IA rechazó la clave. Revisala en Ajustes": "Your AI provider rejected the key. Check it in Settings", "Tu proveedor de IA dice que llegaste a un límite de uso o de saldo": "Your AI provider says you hit a usage or credit limit", "Tu proveedor de IA no contestó": "Your AI provider didn't answer", "Tu proveedor de IA no conoce el modelo elegido. Cambialo en Ajustes": "Your AI provider doesn't know the chosen model. Change it in Settings",
  "El proveedor rechazó esa clave. No guardé nada": "The provider rejected that key. Nothing was saved", "El proveedor no conoce ese modelo. Revisá el nombre. No guardé nada": "The provider doesn't know that model. Check the name. Nothing was saved", "La clave existe, pero no tiene saldo o llegó a su límite de uso. No guardé nada": "The key exists, but it has no credit or hit its usage limit. Nothing was saved",
  "El proveedor no aceptó el pedido. Puede que ese modelo no sirva para conversar. No guardé nada": "The provider didn't accept the request. That model may not be made for chat. Nothing was saved", "No pude comprobarla: el proveedor no contestó. No guardé nada": "Couldn't check it: the provider didn't answer. Nothing was saved", "No pude comprobarla: el proveedor contestó algo raro. No guardé nada": "Couldn't check it: the provider gave an odd answer. Nothing was saved",
  "Esa dirección no sirve. Tiene que empezar con https://": "That address won't work. It has to start with https://", "Falta el nombre del modelo": "The model name is missing", "Falta la clave de ese proveedor": "The key for that provider is missing", "Eso no parece una clave. Copiala de nuevo, entera": "That doesn't look like a key. Copy it again, all of it", "Esa clave es de otro proveedor. Fijate cuál elegiste. No la mandé a ningún lado": "That key belongs to another provider. Check which one you chose. It wasn't sent anywhere",
  "Esta computadora no tiene un llavero cifrado, así que no la guardo": "This computer has no encrypted keychain, so it won't be saved", "El llavero no respondió. Fijate que esté desbloqueado": "The keychain didn't respond. Check that it's unlocked",
};
// Los nombres que aparecen en el panel de código.
const CODIGO = { redactor: "writer", clasificador: "sorter", buscador: "finder", caja: "cashier", persona: "person", fabrica: "factory", Ficha: "Ticket", "máquinas": "machines", cintas: "belts", salida_elegida: "chosen_output", consulta: "question", reclamo: "claim", si: "yes" };

export const IDIOMAS = ["es", "en"];
let idioma = "es";
export const lugarNumeros = () => (idioma === "en" ? "en-US" : "es-AR");
export function tr(texto, ...datos) {
  const t = idioma === "en" && Object.hasOwn(EN, texto) ? EN[texto] : texto;
  return datos.length ? t.replace(/\{\}/g, () => datos.shift()) : t;
}
export const nombresEnCodigo = (codigo) => (idioma === "en" ? codigo.replace(/[\p{L}_]+/gu, (p) => (Object.hasOwn(CODIGO, p) ? CODIGO[p] : p)) : codigo);

/* ---------- Textos fijos de la página ---------- */
// Se anotan una vez, en español, y se reescriben en cada cambio de idioma.
const fijos = [];
for (const e of document.querySelectorAll("title, body *")) {
  for (const a of ["aria-label", "placeholder"]) if (Object.hasOwn(EN, e.getAttribute(a) ?? "")) { const original = e.getAttribute(a); fijos.push(() => e.setAttribute(a, tr(original))); }
  const sola = e.childNodes.length === 1; // si el juego cambió este texto, el nodo ya es otro: se escribe en el elemento
  for (const n of e.childNodes) {
    const original = n.nodeType === Node.TEXT_NODE && n.data.trim();
    if (original && Object.hasOwn(EN, original)) { const [antes, despues] = n.data.split(original); fijos.push(() => ((sola ? e : n).textContent = antes + tr(original) + despues)); }
  }
}
export function ponerIdioma(cual) { idioma = cual; document.documentElement.lang = cual; for (const f of fijos) f(); }
