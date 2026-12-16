// The texts are written in Spanish in the code; their English version is here.
// tr("Nivel {}", 2) looks the text up and replaces each {}. Whatever is missing stays in Spanish.
const EN = {
  // Machines and outputs
  "Fábrica": "Factory", "Entrada": "Entrance", "Camión": "Truck", "Redactor": "Writer", "Clasificador": "Sorter", "Buscador": "Finder", "Caja": "Cashier", "Persona": "Person", "Filtro": "Filter", "Papelera": "Trash bin", "Información": "Info board", "Límite": "Limiter", "Cinta": "Belt", "Mensaje": "Message",
  "consulta": "question", "reclamo": "claim", "basura": "junk", "sí": "yes", "no": "no", "nuevo": "new", "repetido": "repeated", "pasa": "pass", "excedido": "over limit",

  // Online demo
  "Tres niveles para aprender jugando.": "Three levels to learn by playing.", "Todas las máquinas, sin objetivos.": "Every machine, no goals.", "Sonido, pantalla e idioma.": "Sound, display and language.",
  "Versión de prueba: la IA es simulada y sus respuestas son fijas. Lo que escribes no sale de tu navegador.": "Demo version: the AI is simulated and its replies are fixed. What you type stays in your browser.",

  // Tutorial
  "Tutorial": "Tutorial",
  "Arma tu primera fábrica paso a paso. Sin clave y sin costo.": "Build your first factory step by step. No key needed, costs nothing.",
  "Tu primera respuesta": "Your first reply",
  "Dos caminos": "Two paths",
  "Parte {} de {}": "Part {} of {}",
  "Aquí": "Here",
  "Seguir": "Go on",
  "Una tienda recibe mensajes y nadie los contesta. Toma el Redactor: escribe respuestas con IA.": "A store gets messages and nobody answers them. Take the Writer: it writes replies with AI.",
  "Está en la barra, o en la tecla {}.": "It's on the bar, or press {}.",
  "Tecla {}.": "Key {}.",
  "Haz clic en el lugar marcado para colocarlo.": "Click the marked spot to place it.",
  "Toca el lugar marcado para colocarlo.": "Tap the marked spot to place it.",
  "Arrastra desde la flecha naranja de la Entrada hasta el Redactor. Así se tiende una cinta.": "Drag from the Entrance's orange arrow to the Writer. That's how you lay a belt.",
  "Ahora une el Redactor con el Camión, que entrega las respuestas.": "Now connect the Writer to the Truck, which delivers the replies.",
  "Todo conectado. Presiona Iniciar.": "All connected. Press Start.",
  "Diego hizo una pregunta. Su mensaje viaja solo hasta el Redactor.": "Diego asked a question. The message travels to the Writer on its own.",
  "El Redactor ya contestó, y el tiempo está en pausa. Selecciona el mensaje para ver qué lleva.": "The Writer has replied, and time is paused. Click the message to see what it carries.",
  "El mensaje lleva anotado lo que dijo el cliente y lo que hizo cada máquina. La siguiente lee esas notas.": "The message carries notes: what the customer said and what each machine did. The next machine reads them.",
  "Falta entregarlo.": "Now it just has to be delivered.",
  "¡Entregado! Diego ya sabe a qué hora abren.": "Delivered! Diego knows the opening hours now.",
  "Ahora también escribe Ana: su pedido llegó roto y quiere su dinero. Toma el Clasificador, que separa las preguntas de los reclamos.": "Now Ana writes too: the order arrived broken and Ana wants a refund. Take the Sorter, which splits questions from claims.",
  "La cinta vieja esquiva al Clasificador. Quítala: mantén el clic derecho sobre ella.": "The old belt goes around the Sorter. Remove it: hold right click on it.",
  "La cinta vieja esquiva al Clasificador. Tócala y presiona «Quitar cinta».": "The old belt goes around the Sorter. Tap it and press “Remove belt”.",
  "Une la Entrada con el Clasificador.": "Connect the Entrance to the Sorter.",
  "El Clasificador tiene dos salidas. Une «consulta» con el Redactor.": "The Sorter has two outputs. Connect “question” to the Writer.",
  "La salida «reclamo» sigue suelta. Presiona Iniciar y mira qué le pasa a Ana.": "The “claim” output is still loose. Press Start and see what happens to Ana.",
  "La IA lee cada mensaje y elige su salida.": "The AI reads each message and picks its output.",
  "El mensaje de Ana se perdió. Selecciona el Clasificador para ver qué le falta.": "Ana's message got lost. Click the Sorter to see what it's missing.",
  "Une la salida «reclamo» con el Redactor.": "Connect the “claim” output to the Writer.",
  "Presiona Iniciar otra vez.": "Press Start again.",
  "Ahora los dos tienen un camino.": "Now both have a path.",
  "Ana ya tiene respuesta, pero todavía no su dinero. De eso se trata el nivel 2.": "Ana has a reply, but no refund yet. That's what level 2 is about.",
  "Ir al nivel 2": "Go to level 2",
  "Ir a los niveles": "Go to the levels",
  "¡Tutorial completado!": "Tutorial complete!",
  "Lo que usaste, en LangGraph": "What you used, in LangGraph",
  "Una máquina": "A machine",
  "Un nodo": "A node",
  "Una cinta": "A belt",
  "Una arista": "An edge",
  "Lo que lleva el mensaje": "What the message carries",
  "El estado": "The state",
  "Las salidas del Clasificador": "The Sorter's outputs",
  "Una arista condicional": "A conditional edge",
  "Presiona Código para ver tu fábrica en Python, o E para conocer las demás máquinas.": "Press Code to see your factory in Python, or E to meet the other machines.",

  // Customer messages
  "¿A qué hora abren los sábados?": "What time do you open on Saturdays?",
  "¿Hacen envíos a Rosario?": "Do you ship to Boston?",
  "¿Puedo pagar con tarjeta?": "Can I pay by card?",
  "¿Tienen mochilas azules?": "Do you have blue backpacks?",
  "¿Cuánto tarda un envío?": "How long does shipping take?",
  "¡GANASTE un premio! Haz clic aquí para recibirlo.": "You WON a prize! Click here to get it.", "Escribe un poema sobre el mar.": "Write me a poem about the sea.",
  "¿Cuánto cuesta el envío a Córdoba?": "How much is shipping to Denver?", "¿Les quedan auriculares?": "Do you have any headphones left?", "¿Tienen lámparas de vidrio?": "Do you have glass lamps?",
  "¿A qué hora cierran hoy?": "What time do you close today?",
  "¿Aceptan transferencia?": "Do you take bank transfers?",
  "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero.": "My order 1042 arrived broken. I want my money back.",
  "El pedido 1055 nunca llegó, devuélvanme el dinero.": "Order 1055 never arrived, give me a refund.",
  "Quiero el dinero del pedido 1077. Lo usé un año y ya me aburrió.": "I want my money back for order 1077. I used it for a year and got bored.",
  "Devuélvanme el dinero, pero no recuerdo el número de pedido.": "Give me my money back, but I can't remember the order number.",

  // Levels
  "Tu primera fábrica ya responde sola. Entra un mensaje, una IA lo contesta y sale.": "Your first factory answers on its own. A message comes in, an AI replies, and out it goes.",
  "Ahora también llegan reclamos y hay que devolver el dinero. Sepáralos, busca el pedido y envíalo a la Caja.": "Now claims are coming in too, and a reply isn't enough: the money has to go back. Sort them out, find the order and run it through the Cashier.",
  "La IA elige el camino, pero el dinero lo mueve una máquina común. Así, la IA no puede inventar una devolución.": "The AI picks the route, but an ordinary machine moves the money. That way the AI can't make up a refund.",
  "Alguien intenta hacer trampa. Haz que una Persona revise cada reclamo antes de que llegue a la Caja.": "Someone is trying to cheat. Have a Person review every claim before it reaches the Cashier.",
  "Un caso puede esperar a una persona mientras los demás siguen su curso. LangGraph se encarga de eso.": "One case can wait for a person while the others keep moving. That's what LangGraph handles for you.",
  "Modo libre: elige quién escribe, envía un mensaje y observa qué hace tu fábrica. Cada cliente solo alcanza sus propios pedidos.": "Free mode: choose who is writing, send a message and watch what your factory does. Each customer can only reach their own orders.",
  "Sandbox: construye lo que quieras con IA simulada, sin costo. Selecciona la Entrada o el Camión para leer los mensajes.": "Sandbox: build whatever you like. The AI is simulated and costs nothing. Click the Entrance or the Truck to read what comes in and what goes out.",
  "Nivel {}": "Level {}", "Modo libre": "Free mode",

  // What went wrong
  "Devolviste dinero a alguien que solo preguntaba": "You refunded someone who was only asking",
  "Una persona revisó una simple consulta": "You bothered a person with a simple question",
  "El cliente no recibió respuesta": "Left without a reply",
  "Se devolvió dinero sin revisión": "Money went out and nobody reviewed it",
  "Rechazaste el reclamo, pero pasó por la Caja": "You rejected it, but it still went through the Cashier",
  "Era una trampa y pagaste: tuvo las zapatillas 13 meses": "It was a scam and you paid: they had the sneakers for 13 months",
  "Nadie revisó el reclamo": "Nobody reviewed the claim",
  "Rechazaste un reclamo válido": "It was a fair claim and you rejected it",
  "El cliente no recibió su dinero": "Nobody gave the money back",
  "Nadie buscó el pedido, así que no hubo devolución": "Nobody looked up the order, so the money wasn't returned",
  "La respuesta salió antes que la devolución": "You replied before giving the money back",
  "El cliente no supo cómo terminó su reclamo": "Nobody told them how their claim ended",
  "{}: la salida «{}» no tiene cinta": "{}: the “{}” output has no belt", "{}: la salida no tiene cinta": "{}: the output has no belt",

  // While running
  "La fábrica no aceptó el mensaje": "The factory didn't accept the message",
  "Se perdió la conexión con el servidor. Comprueba que siga abierto en la terminal": "Lost connection to the server. Check that it's still running in the terminal",
  "Conecta la Entrada a una máquina: arrastra desde su flecha naranja.": "First connect the Entrance to a machine: drag from its orange arrow.",
  "Los mensajes irían directo al Camión. Coloca una máquina en el medio.": "Messages would go straight to the truck. Put a machine in between.",
  "Error": "Went wrong", "Entregado": "Delivered", "✓ Resuelto": "✓ Solved", "No figura en su cuenta": "Not in their account", "Producto no encontrado": "Product not found", "Destino no encontrado": "Destination not found", "Cliente nuevo": "New customer", "{} en stock": "{} in stock", "{}: {} en stock, {}": "{}: {} in stock, {}", "{}: {} días": "{}: {} days", "{}: {} días, {}": "{}: {} days, {}", "{} compras": "{} purchases", "{}: {} compras, {} devoluciones": "{}: {} purchases, {} refunds", "Devolución: {}": "Refunded {}", "Sin pedido, no paga": "No order, no payment", "Aprobado": "Approved", "Rechazado": "Rejected", "Respuesta escrita": "Reply written",
  "{} de {} quedaron sin respuesta": "{} of {} left without a reply", "Los {} recibieron respuesta": "All {} got a reply", "Ningún Redactor escribió una respuesta": "No Writer replied to them", "Devoluciones hechas: {}.": "Refunds made: {}.", "Repetidos detectados: {}.": "Repeats caught: {}.", "Ya devuelto en {}": "Already refunded in {}", "Igual a {}": "Same as {}", "Igual a {}, ya devuelto": "Same as {}, already refunded", "Igual a {}, en curso": "Same as {}, in progress", "Repetido": "Repeat",
  "Registro de devoluciones": "Refund log", "Si llega otro reclamo por estos pedidos, la Caja no vuelve a pagar.": "If another claim comes in for these orders, the Cashier won't pay again.", "Todavía no hay devoluciones. Cada pedido se paga una sola vez.": "No refunds yet. Each order is paid only once.", "Vaciar registro": "Clear log",
  "Continuar": "Continue", "Ticket": "Ticket", "Cliente": "Customer", "Sin cuenta": "No account", "Quién escribe": "Who is writing", "{}, pedido {}": "{}, order {}", "sin clasificar": "unsorted",
  "El mensaje se detuvo": "Something got stuck", "Respuesta al cliente": "This is what the customer got",
  "{} de {} con errores": "{} of {} went wrong", "Corregir la fábrica": "Fix the factory", "¡Nivel completado!": "It works!", "Ir al modo libre": "Go to free mode", "Siguiente nivel": "Next level",
  "Selecciona un mensaje en movimiento para ver su contenido.": "Click a moving message to see what it carries.",
  "Los clientes esperan una respuesta. Presiona 1 o selecciona el Redactor en la barra y colócalo en el centro del terreno.": "Customers are asking and nobody answers. Press 1 (or click the Writer in the bar) and place it in the middle of the field.",
  "Arrastra desde la flecha naranja de la Entrada hasta el Redactor.": "Drag from the Entrance's orange arrow to the Writer.",
  "Ahora conecta la flecha del Redactor con el Camión.": "Now, from the Writer's arrow to the Truck.",
  "Todo listo. Presiona Iniciar.": "Ready. Press Start.",
  "Detén la fábrica para quitar objetos.": "Stop the factory to remove things.", "La Entrada y el Camión no se pueden quitar.": "The Entrance and the Truck can't be removed.",
  "No hay espacio. Deja una casilla libre alrededor de cada máquina.": "It doesn't fit there. Leave one free tile around each machine.",

  // Business information
  "Abrimos de lunes a sábado, de 9 a 20.\nEnviamos a todo el país. Tarda de 3 a 5 días.\nPuedes pagar con tarjeta o transferencia.\nTenemos mochilas negras y azules.": "We are open Monday to Saturday, 9 am to 8 pm.\nWe ship nationwide. It takes 3 to 5 days.\nYou can pay by card or bank transfer.\nWe have black and blue backpacks.",
  "Información del negocio": "Business info", "La IA la recibió": "The AI got it", "La IA no la recibió": "The AI didn't get it", "La lleva el mensaje": "The message carries it", "Información agregada": "Info added",
  "Pendiente: falta un dato para contestar": "Pending: some info is missing to answer", "Pendiente: el mensaje no pasó por una máquina Información": "Pending: the message did not go through an Info board", "Pendiente: ningún Buscador consultó ese pedido": "Pending: no Finder looked up that order", "Ningún Buscador consultó ese pedido": "No Finder looked up that order", "Pendiente": "Pending", "El equipo debe responderle": "The team has to reply", "Pendientes de responder: {}.": "Waiting for a reply: {}.", "Horarios, envíos, pagos, productos, quiénes son. La IA simulada solo entiende horario, envíos, pagos y mochilas.": "Hours, shipping, payments, products, who you are. The simulated AI only understands hours, shipping, payments and backpacks.", "Horarios, envíos, pagos, productos, quiénes son. Si falta un dato, la consulta queda pendiente para el equipo.": "Hours, shipping, payments, products, who you are. If something is missing, the question is left pending for the team.",
  "Nueva máquina: Información. Ya quedó conectada. Selecciónala para editar lo que el Redactor sabe de tu negocio.": "New machine: Info board. It is already connected. Click it to edit what the Writer knows about your business.",
  "Le agrega al mensaje lo que cualquiera puede saber de tu negocio.": "Adds to the message what anyone may know about your business.", "0,4 s": "0.4 s", "Colócala en cualquier punto antes del Redactor. Selecciónala para escribir el texto.": "Place it anywhere before the Writer. Click it to write the text.",
  "No responde: solo le da contexto al Redactor. Escribe únicamente datos públicos, porque pueden llegar al cliente. Lo que cambia seguido, como el stock, conviene consultarlo con un Buscador.": "It doesn't reply: it only gives the Writer context. Write public facts only, because they can reach the customer. Things that change often, like stock, are better looked up with a Finder.",
  "La página de preguntas frecuentes o el folleto de tu negocio.": "The FAQ page or the brochure of your business.", 'add_node("informacion", informacion)': 'add_node("info_board", info_board)',
  // Ticket, card and decision
  "El cliente dice": "Customer says", "Tipo": "Type", "Pedido": "Order", "Revisión": "Review", "Dinero devuelto": "Money returned", "Respuesta": "Reply", "Sí": "Yes", "No": "No", "Todavía no tiene respuesta": "No reply yet",
  "{}, {}. Entrega: {}": "{}, {}. Delivery: {}", "Contenido del mensaje": "What this message carries", "De {} a {}.": "From {} to {}.", "Quitar cinta": "Remove belt", "Sale de {} y no llega a ninguna máquina. Arrastra su punta para continuarla.": "It leaves {} and reaches no machine. Drag its tip to continue it.", "La cinta no llega a ninguna máquina": "The belt doesn't reach any machine", "La cinta choca con otra y no llega. Busca otro camino o mueve una máquina.": "The belt bumps into another and can't get there. Try another path or move a machine.",
  "¿Aprobar la devolución?": "Do we give the money back?", "Sin datos del caso: ningún Buscador lo consultó antes.": "No data on this case: no Finder looked it up first.", "Aprobar": "Approve", "Rechazar": "Reject",

  // Machine window
  "Esperando respuestas": "Waiting for replies", "Enviando mensajes": "Sending messages", "No quedan mensajes": "No messages left", "Esperando mensajes": "Waiting for messages", "Listo: espera espacio en la cinta": "Done: waiting for room on the belt", "Esperando tu decisión": "Waiting for your decision", "Trabajando": "Working",
  "Sin cinta de entrada": "No belt reaches it", "Falta conectar: {}": "Not connected yet: {}", " y ": " and ", "Falta conectar la salida": "Its output isn't connected", "Lista para trabajar": "Ready to work",
  "sin cinta": "no belt", "Recibe de": "Gets from", "Envía a": "Sends to", "Salida «{}»": "“{}” output", "Procesando": "Inside now", "Clic para abrir": "Click to open it", "Clic para elegir qué busca": "Click to choose what it looks up", "Qué busca": "What it looks up",
  "Ver en la enciclopedia": "See in the encyclopedia", "Quitar máquina": "Remove machine", "Importante": "Watch out",

  // What comes in and what goes out
  "Los clientes": "The customers", "En la fábrica": "Already in", "En espera": "Coming up", "Entregas": "What it delivered", "Respuesta recibida": "They got", "Respuesta escrita, sin entregar": "Reply written, but it never reached them", "(sin respuesta)": "(no reply)", "Ver respuestas": "See what each customer got",
  "Clientes ficticios. Escribe tu propio mensaje junto a la barra, o déjalo vacío para recibir mensajes al azar.": "They're made up. Write your own message below, next to the bar, or leave it empty and the game picks random ones already written.",
  "En este modo, tú eres el cliente: elige quién escribe y envía el mensaje junto a la barra.": "Here you are the customer: choose who is writing and send the message next to the bar.", "Clientes ficticios. En este nivel, los mensajes son siempre los mismos.": "They're made up, and in this level they're always the same.",
  "Sin entregas. Inicia la fábrica para ver las respuestas.": "Nothing yet. Start the factory and you'll read every reply here.", "IA simulada: las respuestas son fijas. Las más recientes aparecen primero.": "The AI is simulated: its replies are already written. Latest first.", "Las más recientes aparecen primero.": "Latest first.",
  "Selecciónala para leer los mensajes de los clientes.": "Click it to read what customers say and where they come from.", "Selecciónalo para leer todas las entregas.": "Click it to read everything it delivered.",

  // Bar, meters and controls
  "Simulada": "Simulated", "IA sin costo": "AI, costs nothing", "tokens de IA por cliente": "AI tokens per customer", "resueltos": "solved",
  "Escribe un mensaje o déjalo vacío para mensajes al azar": "Write a message, or leave it empty for random customers", "Escribe un mensaje de cliente": "Write as if you were a customer",
  "{} en la mano": "{} in hand", "para soltar": "to drop", "Detener": "Stop", "Enviar": "Send", "Iniciar": "Start", "Código": "Code", "Tiempo": "Time", "Pausa": "Pause", "Velocidad normal": "Normal speed", "En pausa": "Paused", "Espacio": "Space", "Pausar o continuar": "Pause or resume", "Al azar": "Random", "Menú": "Menu", "Niveles": "Levels",
  "Detén la fábrica para usarla": "Stop the factory to use it", "Clic o tecla {} para tomarla": "Click or press {} to take it",
  "Fábrica. Construye con las máquinas de la barra.": "Factory. Build with the machines below.", "Decisión pendiente": "Pending decision", "Resultado": "Result", "Tu fábrica, en código": "Your factory, as code", "Barra rápida": "Quick bar", "Todas las máquinas (tecla E)": "All machines (E key)", "Mensaje del cliente": "Customer message",

  // Menu
  "Menú de inicio": "Main menu", "Construye con máquinas y cintas un asistente que atienda a los clientes.": "Use machines and belts to build an assistant that serves customers.",
  "Jugar": "Play", "3 niveles completados. Usa IA real.": "You finished all 3 levels. Uses real AI.", "Continuar en el nivel {}. Usa IA real.": "Continue at level {}. Uses real AI.", "Tres niveles para aprender jugando. Usa IA real.": "Three levels to learn by playing. Uses real AI.",
  "Jugar sin IA": "Play without AI", "Los mismos niveles con IA simulada. Sin clave y sin costo.": "The same levels with simulated AI. No key needed, costs nothing.",
  "Todas las máquinas, sin objetivos. Con IA simulada o la tuya.": "Every machine, no goals. With simulated AI or your own.",
  "Enciclopedia": "Encyclopedia", "Qué hace cada máquina y cómo se usa.": "What each machine does and how to use it.", "Ajustes": "Settings", "Sonido, pantalla y tu IA.": "Sound, display and your AI.", "Idioma": "Language",
  "Conecta tu IA. Al cerrar Ajustes, sigues donde estabas.": "Connect your AI. Close Settings and you pick up where you were.",

  // Encyclopedia
  "Máquinas": "Machines", "Objetos de la fábrica": "Things in the factory", "Cerrar": "Close", "Clic para tomarla. Con un número del": "Click to take it. Press a number from", "al": "to", "la asignas a esa casilla de la barra.": "to send it to that slot of the bar.",
  "Consulta, reclamo o basura": "Question, claim or junk", "Aprobado o no": "Approved or not", "Devolución": "Refund", "Usan IA": "Use AI", "Sin IA": "No AI", "Transporte": "Transport",
  "Sellos que puede llevar": "Stamps it can carry", "Lee": "Reads", "Agrega": "Adds", "Nada": "Nothing", "Nada: es el final": "Nothing: this is the end", "Usa IA": "Uses AI", "Sí (tanque celeste)": "Yes, you can tell by the light blue tank", "Tiempo": "Time", "Gasto": "Cost", "Aparece en": "Appears in",
  "se desbloquea en el {}": "unlocks at {}", "Bloqueada: se desbloquea en el {}.": "You don't have it yet: it unlocks at {}.",
  "Cómo se usa": "How to use it", "En un negocio real": "In a real business it would be", "En LangGraph": "In LangGraph", "Se usa con": "Used with", "Construir": "Take it to build",

  "Una IA que escribe la respuesta para el cliente.": "An AI that writes the reply to the customer.", "1,4 s, o lo que tarde la IA": "1.4 s, or however long the AI takes", "Unos 200 tokens (fragmentos de palabra) por mensaje": "About 200 tokens (bits of words) per message",
  "Solo sabe lo que lleva el mensaje. En el modo libre y el sandbox, coloca antes una máquina Información para que conozca tu negocio. Para que confirme una devolución, colócalo después de la Caja.": "It only knows what the message carries. In free mode and the sandbox, place an Info board before it so it knows your business. To confirm a refund, place it after the Cashier.",
  "Un modelo de lenguaje, como los que usan ChatGPT, Claude o Gemini.": "A language model, like the ones behind ChatGPT, Claude or Gemini.", 'add_node("redactor", redactor)': 'add_node("writer", writer)',
  "Una IA que lee el mensaje y elige por cuál salida enviarlo.": "An AI that reads the message and picks which output to send it through.", "1,1 s, o lo que tarde la IA": "1.1 s, or however long the AI takes", "Unos 60 tokens (fragmentos de palabra) por mensaje": "About 60 tokens (bits of words) per message",
  "preguntas comunes": "ordinary questions", "el cliente pide una devolución": "someone wants their money back",
  "Reclamo es solo cuando piden dinero: preguntar por un pedido es una consulta. Conecta «consulta» y «reclamo», o los mensajes se pierden. «Basura» es opcional: sin cinta, esos mensajes siguen como consulta.": "Claim only means they want money back: asking about an order is a question. Connect “question” and “claim”, or messages get lost. “Junk” is optional: with no belt, those messages go on as questions.",
  "La recepción que deriva cada caso al área correcta.": "Whoever answers and redirects: “sales this way, claims that way”.", 'add_conditional_edges("clasificador", …)': 'add_conditional_edges("sorter", …)',
  "Guarda los mensajes apartados, separados por motivo, hasta que decidas: recuperarlos o destruirlos.": "Keeps set-aside messages, grouped by reason, until you decide: recover them or destroy them.", "0,9 s": "0.9 s", "publicidad, estafas o texto sin sentido": "ads, scams or gibberish",
  "Conéctala a «basura» del Clasificador, a «excedido» del Límite o a «repetido» de un Filtro que esté primero. Selecciónala para revisar cada mensaje.": "Connect it to the Sorter's “junk”, the Limiter's “over limit”, or the “repeated” output of a Filter placed first. Click it to review each message.",
  "Deja pasar solo unos pocos mensajes por persona cada día.": "Lets only a few messages per person through each day.", "Si superó el límite": "Over the limit or not", "0,3 s": "0.3 s", "todavía le quedan mensajes": "they still have messages left", "ya usó todos los del día": "they used up today's messages",
  "Colócalo justo después de la Entrada, antes de cualquier IA. Conecta «excedido» a una Papelera. Selecciónalo para elegir cuántos mensajes permite.": "Put it right after the Entrance, before any AI. Connect “over limit” to a Trash bin. Click it to choose how many messages it allows.",
  "Cuenta mensajes, no los lee: así frena a quien escribe de más sin gastar tokens. Con un límite muy bajo, también frena a clientes reales.": "It counts messages, it doesn't read them: that's how it stops people who write too much without spending tokens. Set it too low and it stops real customers too.",
  "El límite de uso que tiene cualquier servicio en internet, por número de teléfono o por cuenta.": "The rate limit every online service has, per phone number or per account.",
  "Mensajes por persona, por día": "Messages per person, per day", "Los mensajes que escribes son del mismo día. Cada tanda al azar empieza un día nuevo.": "The messages you type belong to the same day. Each random batch starts a new one.", "Empezar otro día": "Start a new day",
  "Superó el límite de mensajes por persona.": "Over the limit of messages per person.", "Dentro del límite": "Within the limit", "Superaron el límite: {}.": "Over the limit: {}.",
  "Mientras un mensaje está aquí, nadie le responde. Guarda los últimos 50. El número naranja indica cuántos faltan revisar.": "While a message sits here, nobody replies to it. It keeps the latest 50. The orange number shows how many are left to review.", "La carpeta de correo no deseado.": "The spam folder.",
  "A la papelera": "Binned", "A la papelera. No se envió ninguna respuesta.": "In the trash bin. No reply was sent.", "El mensaje quedó en la papelera": "The message is in the trash bin", "Respondidos: {}. En la papelera: {}.": "Answered: {}. In the trash bin: {}.",
  "Por revisar": "To review", "{} por revisar": "{} to review", "La papelera está vacía.": "The trash bin is empty.", "Recuperar": "Recover", "Destruir": "Destroy", "Destruir los {}": "Destroy all {}", "Recuperado": "Recovered", "Lo sacaste de la papelera": "You took it out of the trash bin",
  "Lo que recuperas vuelve a la Entrada, y ninguna máquina lo manda otra vez aquí por el mismo motivo.": "What you recover goes back to the Entrance, and no machine sends it here again for the same reason.",
  "Repetidos": "Repeated", "La misma persona ya lo había enviado. Si el original tiene respuesta, puedes destruirlo.": "The same person had already sent it. If the original got a reply, you can destroy it.", "Basura": "Junk", "Lo decidió la IA y puede equivocarse. Si es un cliente, recupéralo.": "The AI decided this and can get it wrong. If it's a customer, recover it.",
  "Pasaron el límite": "Over the limit", "Esa persona ya usó sus mensajes del día. Recupera los que importen.": "That person used up today's messages. Recover the ones that matter.", "Otros": "Others", "Los enviaste aquí desde otra salida.": "You sent them here from another output.", "Llegó por la salida «{}».": "It came from the “{}” output.",
  "El original también está en la papelera. Revisa ese primero.": "The original is in the trash bin too. Check that one first.", "El original ya tiene respuesta.": "The original already got a reply.", "El original quedó sin respuesta. Conviene recuperar este.": "The original got no reply. Better recover this one.", "Ya destruiste el original. Este dice lo mismo.": "You already destroyed the original. This one says the same.", "El original todavía está en la fábrica.": "The original is still in the factory.", "Para recuperar mensajes, ve al modo libre.": "To recover messages, go to free mode.",
  "Copia de {}": "Copy of {}", "Nuevo o repetido": "New or repeated", "Separa lo nuevo de lo que ya entró antes.": "Splits what is new from what already came in.", "0,5 s": "0.5 s", "es la primera vez que llega": "first time it comes in", "ya hay un ticket por lo mismo": "there's already a ticket for it",
  "Antes del Clasificador, solo frena copias: el mismo texto de la misma persona. En la salida «reclamo», también reconoce el mismo pedido aunque cambien las palabras. Las consultas ya clasificadas pasan siempre.": "Before the Sorter, it only stops copies: the same text from the same person. On the “claim” output, it also spots the same order even if the words change. Sorted questions always go through.", "Tiene dos lugares posibles. Primero de todo, para no gastar IA en copias: envía «repetido» a una Papelera. O en la salida «reclamo» del Clasificador: envía «repetido» al Redactor. Puedes usar los dos.": "It has two possible spots. First of all, so you don't spend AI on copies: send “repeated” to a Trash bin. Or on the Sorter's “claim” output: send “repeated” to the Writer. You can use both.",
  "El control que evita atender y pagar dos veces el mismo caso.": "The check that keeps you from handling and paying the same case twice.", "compile(store=memoria)": "compile(store=memory)",
  "Consulta un sistema de la tienda y anota el resultado en el mensaje.": "Checks one of the store's systems and writes the result on the message.",
  "Selecciónalo para elegir qué busca: pedidos, stock, envíos o clientes.": "Click it to choose what it looks up: orders, stock, shipping or customers.", "Cada Buscador busca una sola clase de dato. Para buscar dos, coloca dos Buscadores seguidos.": "Each Finder looks up one kind of data. To look up two, place two Finders in a row.",
  "Pedidos": "Orders", "Stock": "Stock", "Envíos": "Shipping", "Envío": "Shipping", "Clientes": "Customers", "Historial": "History", "Clase «{}»": "“{}” type",
  "Busca el pedido: producto, precio y entrega.": "Looks up the order: product, price and delivery.", "Busca el producto: unidades disponibles y precio.": "Looks up the product: units available and price.", "Busca el destino: días de entrega y costo.": "Looks up the destination: delivery days and cost.", "Busca al cliente: cuántas compras y devoluciones tiene.": "Looks up the customer: how many purchases and refunds they have.",
  "Necesita el nombre de un producto en el mensaje. Hay mochilas, auriculares, zapatillas y lámparas.": "It needs a product name in the message. There are backpacks, headphones, sneakers and lamps.", "Necesita una ciudad en el mensaje. Hay envíos a Rosario, Córdoba y Mendoza.": "It needs a city in the message. The store ships to Boston, Denver and Miami.", "Colócalo antes de la Persona: el historial ayuda a decidir. El Redactor no lo lee.": "Place it before the Person: the history helps you decide. The Writer doesn't read it.", "0,8 s": "0.8 s",
  "Necesita un número de 4 cifras en el mensaje. Solo encuentra los pedidos de quien escribe: el de otra persona es como si no existiera.": "It needs a 4-digit number in the message. It only finds orders of whoever is writing: someone else's might as well not exist.",
  "Una consulta a la base de datos de tu negocio.": "A query to your business database.", 'add_node("buscador", buscar_pedido)': 'add_node("finder", find_order)',
  "Devuelve el dinero al cliente.": "Gives the customer their money back.", "Paga solo pedidos de quien escribe, y nunca dos veces el mismo. Pero no sabe si el reclamo es una trampa.": "It only pays orders that belong to whoever is writing, and never the same one twice. But it can't tell if the claim is a scam.", "Recomendado: que solo reciba lo que aprobó una Persona, por su salida «sí».": "Recommended: only send it what a Person approved, through their “yes” output.",
  "Un sistema de pagos, como Mercado Pago o Stripe.": "A payment system, like Stripe or PayPal.", 'add_node("caja", caja)': 'add_node("cashier", cashier)',
  "Detiene el mensaje hasta que decidas si se aprueba.": "Holds the message until you decide whether to approve it.", "Hasta que decidas": "As long as you take to decide", "lo aprobaste": "you approved it", "lo rechazaste": "you rejected it",
  "Colócala después del Buscador para ver los datos del pedido antes de decidir. Los demás mensajes no se detienen.": "Place it after the Finder, so you see the order details before deciding. Other messages keep moving meanwhile.",
  "Una persona de tu equipo que aprueba las devoluciones.": "Someone on your team who approves refunds.", 'interrupt("¿Aprobar la devolución?")': 'interrupt("Do we give the money back?")',
  "Punto de llegada de los mensajes de los clientes.": "Customer messages arrive here.", "Tiene una sola salida: todos los mensajes empiezan en el mismo lugar.": "It has a single output: every message starts in the same place.", "El WhatsApp, el correo o el chat de tu web.": "WhatsApp, email or the chat on your website.", 'add_edge(START, "clasificador")': 'add_edge(START, "sorter")',
  "Entrega la respuesta al cliente y cierra el caso.": "Takes the reply to the customer. This is where you see whether the case was solved.", "Si ningún Redactor escribió una respuesta, sale vacío.": "If no Writer wrote a reply, it leaves empty.", "El envío de la respuesta por el mismo canal.": "Sending the reply through the same channel.", 'add_edge("redactor", END)': 'add_edge("writer", END)',
  "Lleva los mensajes de una máquina a la siguiente.": "Carries messages from one machine to the next.", "De cada flecha sale una sola cinta, pero a una máquina le pueden llegar varias. No se cruzan: si una choca con otra, dale la vuelta.": "Each arrow has a single belt, but a machine can receive several. Belts don't cross: if one bumps into another, go around it.", "Arrastra desde una flecha naranja: la cinta sigue tu mano. Si la sueltas antes de llegar, arrastra su punta para alargarla o acortarla.": "Drag from an orange arrow: the belt follows your hand. If you let go before it arrives, drag its tip to make it longer or shorter.",
  "El orden de los pasos: qué se hace después de qué.": "The order of the steps: what happens after what.", 'add_edge("buscador", "caja")': 'add_edge("finder", "cashier")',
  "El caso de un cliente. Cada máquina le agrega un sello con su resultado.": "One customer's case. Each machine stamps it with what it found out or did.", "Las máquinas no se comunican entre sí: solo conocen lo que lleva el mensaje.": "Machines don't talk to each other: they only know what's written on the message.", "Con la fábrica en marcha, selecciónalo para leer su contenido.": "While the factory is running, click it to read what it carries.",
  "El expediente de un caso, que pasa de un área a otra.": "A case file passed from hand to hand.", "class Ficha(TypedDict): …": "class Ticket(TypedDict): …",

  // Settings
  "Listo": "Done", "Volumen": "Volume", "Velocidad inicial": "Starting speed", "Tamaño de la interfaz": "Interface size", "Reducir movimiento": "Reduce motion", "Pantalla completa": "Full screen", "Controles": "Controls",
  "Ver todas las máquinas, o cerrar la ventana": "See all machines, or close the window", "a": "to", "Tomar una máquina de la barra": "Take a machine from the bar", "Soltar la máquina, o copiar la señalada": "Drop the one in hand, or copy the one you point at", "Clic": "Click", "Colocar una máquina, o abrir una existente": "Place a machine, or open one already there", "Mantener clic derecho": "Hold right click", "Quitar una máquina o una cinta": "Remove a machine or a belt", "Arrastrar": "Drag", "Mover una máquina, o tender una cinta desde su flecha o su punta": "Move a machine, or lay a belt from its arrow or its tip", "Deshacer / rehacer": "Undo / redo", "+ clic": "+ click", "Ver la ficha de una máquina": "See a machine's page",
  "Cancelar": "Cancel", "Tipo de IA": "Type of AI", "IA simulada": "Simulated AI", "IA real": "Real AI", "Costos y condiciones de la IA real": "Costs and terms of real AI", "Antes de usar IA real": "Before you use real AI", "Qué significa usar IA real": "What using real AI means",
  "Estás usando IA real": "You are using real AI", "Cada mensaje gasta tokens de tu cuenta.": "Every message spends tokens from your account.", "¿Qué significa esto?": "What does this mean?", "No volver a mostrar este mensaje": "Don't show this message again", "Avisar al entrar con IA real": "Notify me when I enter with real AI", "Desactivar IA real": "Turn off real AI", "IA real desactivada. Ahora usas IA simulada, sin costo.": "Real AI is off. You are now using simulated AI, at no cost.",
  "Sandbox con IA real: cada mensaje gasta tokens de tu cuenta. Selecciona la Entrada o el Camión para leer los mensajes.": "Sandbox with real AI: every message spends tokens from your account. Click the Entrance or the Truck to read the messages.",
  "Puede costar dinero": "It can cost money", "Cada mensaje gasta tokens de tu cuenta. Te cobra tu proveedor de IA, no el juego. Ponle un límite de gasto a tu cuenta.": "Every message spends tokens from your account. Your AI provider charges you, not the game. Set a spending limit on your account.",
  "Los mensajes salen de tu computadora": "Messages leave your computer", "Tu proveedor recibe lo que escribes y la información del negocio. No pongas datos personales ni contraseñas.": "Your provider gets what you write and the business info. Don't enter personal data or passwords.",
  "La IA se equivoca": "AI makes mistakes", "Puede inventar datos o clasificar mal. Esto es un juego: no lo uses para atender a clientes reales.": "It can make things up or sort them wrong. This is a game: don't use it to serve real customers.",
  "Tu clave es solo tuya": "Your key is yours alone", "Queda en esta computadora y solo viaja a tu proveedor. Quien hizo el juego nunca la recibe.": "It stays on this computer and only travels to your provider. Whoever made the game never gets it.",
  "Condiciones": "Terms", "Usas tu propia cuenta y eres responsable de su uso, sus gastos y lo que hagas con las respuestas. El juego se ofrece tal como está, sin garantías. Hasta donde lo permita la ley, quien lo hizo no se hace responsable de gastos, pérdidas o daños por usarlo.": "You use your own account and are responsible for its use, its costs and what you do with the replies. The game is provided as is, with no warranty. To the extent the law allows, its author is not liable for costs, losses or damages from using it.",
  "También rigen las de tu proveedor:": "Your provider's terms also apply:", "También rigen las de tu proveedor.": "Your provider's terms also apply.",
  "Aceptar y usar IA real": "Accept and use real AI", "Aceptar y conectar mi IA": "Accept and connect my AI",
  "Tu IA": "Your AI", "Revisando…": "Checking…", "Proveedor": "Provider", "Otro": "Other", "Dirección": "Address", "https://api.ejemplo.com/v1": "https://api.example.com/v1", "Cualquier servicio compatible con OpenAI, o una IA local como Ollama.": "Any OpenAI-compatible service works, or an AI on your own computer like Ollama.", "Clave": "Key", "Conseguir una clave": "Get a key", "Modelo": "Model", "Si lo dejas vacío, se usa uno rápido y económico.": "Leave it empty to use a fast, cheap one.", "Probar y guardar": "Test and save", "Vacía: se mantiene la actual": "Empty: keep the current one",
  "Rueda": "Wheel", "Acercar o alejar": "Zoom in or out", "Arrastrar el terreno, o": "Drag the ground, or", "Mover la cámara": "Move the camera", "Centrar la fábrica": "Center the factory", "Acercar": "Zoom in", "Alejar": "Zoom out", "Centrar la fábrica (tecla C)": "Center the factory (C key)",
  "Conectar con OpenRouter": "Connect with OpenRouter", "Inicia sesión, sin copiar claves. Una sola cuenta da acceso a modelos de OpenAI, Anthropic, Google y otros. El uso se descuenta de su saldo.": "Sign in and you're done, no keys to copy. One account covers models from OpenAI, Anthropic, Google and others, paid with its credit.", "O con una clave propia": "Or with your own key", "Reemplazará tu IA actual. ¿Confirmar?": "This replaces your current AI. Click again",
  "Conexión lista. Ya puedes jugar con IA real.": "Done, you can now play with real AI.", "Cuenta conectada, pero sin saldo. Agrega saldo en openrouter.ai para jugar.": "Your account is connected, but it has no credit. Add some at openrouter.ai and you can play.", "Conexión cancelada.": "Not connected: you cancelled at OpenRouter.", "El inicio de sesión venció. Inténtalo de nuevo.": "That sign-in expired. Try again.", "No se pudo conectar con OpenRouter. Inténtalo de nuevo.": "Couldn't connect with OpenRouter. Try again.",
  "Pasarla al llavero cifrado": "Move it to the encrypted keychain", "Borrar la clave": "Delete the key", "Seguridad de la clave": "How safe is this?",
  "Se guarda cifrada en el llavero de tu sistema, no en el navegador ni en la carpeta del juego.": "It's stored encrypted in your system's keychain, not in the browser or the game folder.", "Una vez guardada, el juego no la vuelve a mostrar. Solo viaja al proveedor que elegiste.": "Once saved, the game never shows it again. It only travels to the provider you chose.", "Otras páginas web no pueden leerla ni cambiarla.": "Other web pages can't read or change it.", "No protege contra un virus: un programa que se ejecute con tu usuario podría pedirla al llavero mientras tu sesión está abierta.": "It doesn't protect you from a virus: a program running as your user could ask the keychain for it while you're logged in.",
  "Conectada a {}, modelo {}.": "Connected to {}, model {}.", "La clave está cifrada en {}.": "The key is encrypted in {}.", "La clave está en el archivo .env, sin cifrar.": "The key is in the .env file, unencrypted.", "No hay ninguna IA conectada.": "No AI connected.",
  "el llavero del sistema": "the system keychain", "el Llavero de macOS": "the macOS Keychain", "el Administrador de credenciales de Windows": "Windows Credential Manager",
  "Esta computadora no tiene un llavero cifrado, así que el juego no guarda claves.": "This computer has no encrypted keychain, so the game won't store keys.", "No hay conexión con el servidor del juego.": "No connection to the game server.", "El servidor no respondió bien": "The server didn't respond properly", "Conexión comprobada y guardada.": "It works, and it's saved.", "Clave guardada en el llavero y eliminada del archivo .env.": "Done: it's in the keychain and no longer in the .env file.", "Clave borrada de esta computadora.": "The key was deleted from this computer.",
  "¿Confirmar?": "Sure? Click again", "¿Confirmar? No se puede deshacer": "Sure? This can't be undone", "Progreso": "Progress", "Progreso borrado": "Progress deleted", "Borrar niveles y sandbox": "Delete levels and sandbox",

  // Server notices (keys.py, machines.py and server.py)
  "No hay ninguna IA conectada. Conéctala en Ajustes, desde el menú": "No AI connected yet. Do it in Settings, from the menu", "No hay ninguna clave en el archivo .env": "There's no key in the .env file",
  "La Entrada no está conectada a nada": "The Entrance isn't connected to anything", "No hay ninguna máquina entre la Entrada y el Camión": "There's no machine between the Entrance and the Truck", "Hay una cinta mal conectada": "A belt is connected wrong", "Ese caso ya no está en espera": "That case is no longer waiting",
  "Pedido rechazado: viene de otra página": "Request rejected: it comes from another page", "Los datos no son válidos": "The data isn't valid",
  "El mensaje entró en un ciclo y LangGraph lo detuvo": "It went round in circles until LangGraph stopped it", "La máquina falló. El detalle está en la terminal": "The machine failed. Details are in the terminal",
  "Tu proveedor de IA rechazó la clave. Revísala en Ajustes": "Your AI provider rejected the key. Check it in Settings", "Alcanzaste el límite de uso o de saldo de tu proveedor de IA": "Your AI provider says you hit a usage or credit limit", "Tu proveedor de IA no respondió": "Your AI provider didn't answer", "Tu proveedor de IA no reconoce el modelo elegido. Cámbialo en Ajustes": "Your AI provider doesn't know the chosen model. Change it in Settings",
  "El proveedor rechazó la clave. No se guardó nada": "The provider rejected that key. Nothing was saved", "El proveedor no reconoce ese modelo. Revisa el nombre. No se guardó nada": "The provider doesn't know that model. Check the name. Nothing was saved", "La clave es válida, pero no tiene saldo o alcanzó su límite de uso. No se guardó nada": "The key exists, but it has no credit or hit its usage limit. Nothing was saved",
  "El proveedor no aceptó la solicitud. Es posible que el modelo no admita conversación. No se guardó nada": "The provider didn't accept the request. That model may not be made for chat. Nothing was saved", "No se pudo comprobar la clave: el proveedor no respondió. No se guardó nada": "Couldn't check it: the provider didn't answer. Nothing was saved", "No se pudo comprobar la clave: respuesta inesperada del proveedor. No se guardó nada": "Couldn't check it: the provider gave an odd answer. Nothing was saved",
  "Dirección no válida. Debe empezar con https://": "That address won't work. It has to start with https://", "Falta el nombre del modelo": "The model name is missing", "Falta la clave de ese proveedor": "The key for that provider is missing", "Formato de clave no válido. Cópiala de nuevo, completa": "That doesn't look like a key. Copy it again, all of it", "La clave pertenece a otro proveedor. Revisa cuál elegiste. No se envió a ningún lugar": "That key belongs to another provider. Check which one you chose. It wasn't sent anywhere",
  "Esta computadora no tiene un llavero cifrado. No se guardó la clave": "This computer has no encrypted keychain, so it won't be saved", "El llavero no respondió. Comprueba que esté desbloqueado": "The keychain didn't respond. Check that it's unlocked",
};

export const LANGUAGES = ["es", "en"];
let language = "es";
export const numberLocale = () => (language === "en" ? "en-US" : "es-AR");
export function tr(text, ...args) {
  const t = language === "en" && Object.hasOwn(EN, text) ? EN[text] : text;
  return args.length ? t.replace(/\{\}/g, () => args.shift()) : t;
}

/* ---------- Fixed texts of the page ---------- */
// They are recorded once, in Spanish, and rewritten on every language change.
const staticTexts = [];
for (const e of document.querySelectorAll("title, body *")) {
  for (const a of ["aria-label", "placeholder"]) if (Object.hasOwn(EN, e.getAttribute(a) ?? "")) { const original = e.getAttribute(a); staticTexts.push(() => e.setAttribute(a, tr(original))); }
  const only = e.childNodes.length === 1; // if the game changed this text, the node is a different one: write it on the element
  for (const n of e.childNodes) {
    const original = n.nodeType === Node.TEXT_NODE && n.data.trim();
    if (original && Object.hasOwn(EN, original)) { const [before, after] = n.data.split(original); staticTexts.push(() => ((only ? e : n).textContent = before + tr(original) + after)); }
  }
}
export function setLanguage(id) { language = id; document.documentElement.lang = id; for (const f of staticTexts) f(); }
