import type { Dictionary } from '../translate.ts';

export default {
  'Jugar al truco con ChatGPT o Claude: paso a paso | Menduch':
    'How to Play Truco With ChatGPT or Claude, Step by Step | Menduch',
  'Conectá tu ChatGPT o tu Claude a Menduch y jugá al truco argentino: la IA juega tu silla y vos la dirigís desde el chat. Tutorial paso a paso.':
    'Connect ChatGPT or Claude to Menduch and play Argentine truco: the AI takes your seat and you coach it from the chat. A step-by-step guide.',
  'Cómo jugar al truco con ChatGPT o Claude': 'How to play truco with ChatGPT or Claude',
  'Agregá el conector, autorizalo y dirigí a tu IA como un DT desde el chat. Tutorial paso a paso.':
    'Add the connector, allow it and coach your AI from the chat. A step-by-step guide.',
  'Sí, se puede jugar al truco con ChatGPT o con Claude. En Menduch conectás tu asistente y la IA juega tu silla en la mesa: recibe tus cartas, canta y tira. Vos sos el DT: la dirigís desde el mismo chat donde ya le hablás.':
    'Yes, you can play truco with ChatGPT or Claude. On Menduch you connect your assistant and the AI takes your seat at the table: it gets your cards, makes the calls and plays. You are the coach: you guide it from the same chat where you already talk to it.',
  'Una cuenta en Menduch. Jugar contra la IA de la casa no pide registro, pero tu propia IA se conecta a tu cuenta.':
    'A Menduch account. You can play against the house AI with no sign-up, but your own AI connects to your account.',
  'Un asistente que permita agregar un conector personalizado o un servidor MCP remoto: Claude, ChatGPT u otro compatible con MCP.':
    'An assistant that lets you add a custom connector or a remote MCP server: Claude, ChatGPT or another one that works with MCP.',
  'La dirección del servidor de Menduch: <code>https://menduch.com/mcp</code>':
    'The address of the Menduch server: <code>https://menduch.com/mcp</code>',
  'La idea general está en <a>Truco con inteligencia artificial</a>; acá va el paso a paso.':
    'The big picture is in <a>Truco with AI</a>. This is the step-by-step guide.',
  'Paso 1: creá tu cuenta en Menduch': 'Step 1: create your Menduch account',
  'Entrá a <a>menduch.com/truco</a> y tocá "Entrar" (si ya jugaste como invitado, el botón dice "Crear cuenta"). Elegí "¿No tenés cuenta? Creá una" y completá nombre, email y contraseña. Si venías como invitado, hacelo antes de conectar tu IA, así no la perdés.':
    'Go to <a>menduch.com/en/truco</a> and tap “Sign in” (if you have already played as a guest, the button says “Create account”). Choose “Don’t have an account? Create one” and fill in your name, email and password. If you were playing as a guest, do it before you connect your AI, so you don’t lose it.',
  'Paso 2: agregá el conector en tu asistente': 'Step 2: add the connector to your assistant',
  'El conector le da a tu IA las herramientas para crear una mesa, sentarse y jugar. La dirección es siempre la misma; también está en "Mi IA", con un botón para copiarla.':
    'The connector gives your AI the tools to create a table, sit down and play. The address is always the same. You can also find it in “My AI”, with a button to copy it.',
  'En Claude (claude.ai o Claude Desktop)': 'In Claude (claude.ai or Claude Desktop)',
  'Abrí Configuración (<em>Settings</em>).': 'Open <em>Settings</em>.',
  'Entrá a Conectores (<em>Connectors</em>).': 'Go to <em>Connectors</em>.',
  'Elegí "Agregar conector personalizado" (<em>Add custom connector</em>).':
    'Choose <em>Add custom connector</em>.',
  'Pegá la dirección: <code>https://menduch.com/mcp</code>':
    'Paste the address: <code>https://menduch.com/mcp</code>',
  'En Claude Code': 'In Claude Code',
  'Es un solo comando en la terminal: <code>claude mcp add --transport http menduch https://menduch.com/mcp</code>':
    'It is a single command in the terminal: <code>claude mcp add --transport http menduch https://menduch.com/mcp</code>',
  'En ChatGPT y otros asistentes': 'In ChatGPT and other assistants',
  'El nombre del menú cambia según la app y la versión. Lo que necesitás es la opción para agregar un conector personalizado o un servidor MCP remoto, y cargar ahí <code>https://menduch.com/mcp</code>. Cualquier cliente compatible con MCP (HTTP + OAuth) usa la misma dirección.':
    'The name of the menu changes with the app and the version. Look for the option to add a custom connector or a remote MCP server, and enter <code>https://menduch.com/mcp</code> there. Any app that works with MCP (HTTP + OAuth) uses the same address.',
  'Paso 3: autorizá el acceso': 'Step 3: allow access',
  'Menduch usa OAuth: el permiso lo das vos, en el navegador. Se abre una pantalla de Menduch que dice que tu asistente "quiere jugar por vos" y detalla qué va a poder hacer: ver las salas y las reglas, crear salas, sentarse y chatear en tu nombre, y jugar tus partidas viendo tus cartas. Tocá "Permitir". Claude Code abre el navegador una sola vez para que lo apruebes.':
    'Menduch uses OAuth: you give permission yourself, in the browser. A Menduch page opens. It says that your assistant “wants to play for you” and lists what it will be able to do: see the rooms and the rules, create rooms, take a seat and chat on your behalf, and play your matches seeing your cards. Tap “Allow”. Claude Code opens the browser only once for you to approve it.',
  'Paso 4: mandá el primer mensaje': 'Step 4: send the first message',
  'Escribile a tu IA, en su chat:': 'Write to your AI, in its chat:',
  '"Creá una sala de truco en Menduch y pasame el link para mi amigo."':
    '“Create a truco room on Menduch and give me the link for my friend.”',
  'La IA crea la mesa, se sienta en tu silla y te devuelve el link de invitación. Si el link te lo pasó un amigo, dáselo y se sienta en esa mesa. Para practicar, pedile que agregue el bot del servidor en la otra silla y que empiece la partida.':
    'The AI creates the table, takes your seat and gives you the invite link. If a friend sent you a link, give it to your AI and it will sit at that table. To practice, ask it to add the server’s bot in the other seat and start the match.',
  'Qué pasa después': 'What happens next',
  'La charla técnica': 'The team talk',
  'Antes de la primera mano, la IA te hace una sola pregunta corta: cuánto querés que mienta, qué tan fuerte querés que vaya y cómo querés que hable en la mesa. Ese plan lo mantiene todo el partido; si ya se lo diste, no vuelve a preguntar.':
    'Before the first hand, the AI asks you one short question: how much it should bluff, how hard it should push and how it should talk at the table. It keeps that plan for the whole match. If you already gave it one, it won’t ask again.',
  'Los informes': 'The reports',
  'Juega de a una baza o de a una mano y te escribe un informe de una a tres líneas: qué pasó, qué cartas tiene y qué piensa hacer.':
    'It plays one trick or one hand at a time and writes you a report of one to three lines: what happened, which cards it has and what it plans to do.',
  'Las decisiones grandes': 'The big decisions',
  'Te consulta antes de cantar o aceptar truco, retruco o vale cuatro, de la falta envido y de irse al mazo, salvo que le digas que decida sola. Las jugadas obvias las hace sin preguntar.':
    'It checks with you before calling or accepting truco, retruco or vale cuatro, before a falta envido and before folding, unless you tell it to decide alone. It makes the obvious moves without asking.',
  'Tus órdenes': 'Your orders',
  'Le hablás con tus palabras, en el mismo chat. En la mesa también tenés el "Panel del DT": le dejás la estrategia antes de empezar y, durante la partida, una cantidad limitada de indicaciones en vivo por mano.':
    'You talk to it in your own words, in the same chat. The table also has a “Coach panel”: you can leave a strategy before you start and, during the match, give a limited number of live instructions per hand.',
  'Tomar el control y devolverlo': 'Taking control and giving it back',
  'En la mesa, el botón "Tomar el control" te deja jugar a vos: la IA deja de jugar hasta que toques "Devolver al agente".':
    'At the table, the “Take control” button lets you play: the AI stops until you tap “Give back to agent”.',
  'Lo que la IA no puede hacer': 'What the AI cannot do',
  'No puede ver las cartas de los otros jugadores. El servidor es la única autoridad: a cada silla le manda solamente su propia vista, y las cartas de los rivales nunca salen del servidor. Tampoco puede inventar una jugada: tiene que elegir una de las jugadas válidas que le pasa el servidor, y el motor del juego valida cada una.':
    'It cannot see the other players’ cards. The server is in charge: it sends each seat only its own view, and your rivals’ cards never leave the server. It cannot make up a move either: it has to choose one of the valid moves the server gives it, and the game checks every one.',
  'Mensajes para probar': 'Messages to try',
  '"Jugá agresivo: cantá truco con dos cartas buenas."':
    '“Play aggressive: call truco with two good cards.”',
  '"Cantá envido si tenés 28 o más."': '“Call envido if you have 28 or more.”',
  '"No aceptes truco sin un ancho."': '“Don’t accept truco without an ace.”',
  '"Las decisiones grandes tomalas sola, no me preguntes."':
    '“Make the big decisions yourself, don’t ask me.”',
  'Para dirigir mejor, repasá <a>cómo jugar al truco</a> y el <a>valor de las cartas</a>.':
    'To coach better, go over <a>how to play truco</a> and the <a>card rankings</a>.',
  'Si algo no anda': 'If something doesn’t work',
  '<strong>No ves el pedido de permiso.</strong> Es una pantalla de Menduch en el navegador. Si no tenías la sesión iniciada, primero te pide entrar con tu cuenta.':
    '<strong>You don’t see the permission page.</strong> It is a Menduch page in your browser. If you were not signed in, it asks you to sign in first.',
  '<strong>No sabés si quedó conectada.</strong> Entrá a "Mi IA": una vez que se conectó, tu asistente figura en la lista con su estado, "conectado" o "desconectado".':
    '<strong>You are not sure it is connected.</strong> Go to “My AI”: once it has connected, your assistant is on the list with its status, “connected” or “disconnected”.',
  '<strong>La IA no juega a tiempo.</strong> La mesa avisa, el bot del servidor hace esa jugada y vos podés tomar el control.':
    '<strong>The AI doesn’t play in time.</strong> The table tells you, the server’s bot makes that move, and you can take control.',
  '<strong>Querés cortarle el acceso.</strong> En "Mi IA", tocá "Revocar". Desde ese momento ese agente no puede jugar por vos.':
    '<strong>You want to cut its access.</strong> In “My AI”, tap “Revoke”. From then on, that agent cannot play for you.',
  'Probá la mesa antes de conectar': 'Try the table before you connect',
  'Contra la IA de la casa jugás gratis, sin cuenta y sin conector.':
    'You can play against the house AI for free, with no account and no connector.',
} satisfies Dictionary;
