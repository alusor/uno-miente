<p align="center">
  <img src="public/hero-noir.webp" alt="Ciudad de México en Navidad, estilo noir" width="100%">
</p>

<h1 align="center">Uno Miente</h1>
<p align="center"><b>¿Quién se robó los tokens de Navidad?</b><br>
Noir navideño en la CDMX: resuelve el robo con tres detectives IA. Uno de ellos encubre al ladrón.</p>

<p align="center">
  <a href="https://uno-miente.vercel.app"><b>▶ Jugar en uno-miente.vercel.app</b></a>
</p>

---

## La idea

Es Navidad en la Ciudad de México y alguien se robó los tokens: los créditos de IA de una startup un día antes de su demo, la colección de fichas del Metro, la tanda en cripto de la posada…

Investigas en equipo con **tres detectives de IA**. Cada uno sabe una parte distinta de la verdad, y **uno de ellos es el traidor**: sabe quién es el ladrón y te va a desviar. Interroga a tu equipo, cruza sus versiones con la evidencia y, al final, **acusa al ladrón y al traidor**.

- **Sin registro:** abres el link y ya eres detective (login anónimo de Supabase).
- **Casos generados por IA:** cada caso lo escribe un director de IA, con su propio escenario, sospechosos, pistas y solución.
- **Los detectives se equivocan:** los honestos usan un modelo rápido y pequeño que a veces razona mal, y el traidor miente a propósito. Distinguir un error honesto de una mentira es el juego.

## Cómo se juega

```mermaid
flowchart LR
    A["Tomar el caso"] --> B["Leer el expediente<br/>afectado, sospechosos, evidencia"]
    B --> C["Interrogar al equipo<br/>a todos o a uno"]
    C --> D{"¿Las versiones cuadran<br/>con la evidencia?"}
    D -- "no" --> C
    D -- "sí" --> E["Acusar al ladrón<br/>y al traidor"]
    E --> F["Revelación<br/>solución + confesión + puntaje"]
    F --> G["Ranking"]
```

**Puntaje:** 600 por atrapar al ladrón, 400 por descubrir al traidor y hasta 300 de bono por rapidez si atrapaste al ladrón.

## Arquitectura

```mermaid
flowchart TB
    subgraph Browser["Navegador (Next.js en Vercel)"]
        L["Portada<br/>demo animada + ranking"]
        G["Pantalla de juego<br/>expediente + chat"]
    end

    subgraph Supabase
        AUTH["Auth anónima"]
        EF["Edge Functions<br/>start-game · chat · accuse · new-case"]
        DB[("Postgres + RLS<br/>cases · case_secrets · games · messages")]
        RT["Realtime<br/>nuevos mensajes"]
        ST["Storage<br/>retratos noir"]
    end

    subgraph IA["Modelos"]
        SON["Claude Sonnet 5.5<br/>director del caso"]
        HAI["Claude Haiku 5.5<br/>3 detectives"]
        IMG["OpenAI gpt-image<br/>retratos y animaciones"]
    end

    L -- "signInAnonymously" --> AUTH
    G -- "functions.invoke + JWT" --> EF
    EF -- "service role" --> DB
    EF --> SON
    EF --> HAI
    DB -- "INSERT en messages" --> RT
    RT -- "postgres_changes" --> G
    G -- "select (RLS)" --> DB
    IMG -. "script de assets" .-> ST
    ST -- "image_url" --> G
```

### Un turno de chat

```mermaid
sequenceDiagram
    autonumber
    participant P as Jugador
    participant UI as Chat (navegador)
    participant F as Edge Function chat
    participant DB as Postgres
    participant H as Haiku x3
    participant RT as Realtime

    P->>UI: "¿Quién estaba cerca de la caja fuerte?"
    UI->>F: invoke("chat", {game_id, content, to: "all"})
    F->>DB: valida que la partida sea del jugador
    F->>DB: INSERT mensaje del jugador
    DB-->>RT: nuevo mensaje
    RT-->>UI: aparece la burbuja del jugador
    par Los 3 detectives en paralelo
        F->>H: persona + brief privado + transcript
        H-->>F: respuesta corta en personaje
        F->>DB: INSERT respuesta
        DB-->>RT: nuevo mensaje
        RT-->>UI: "Ruiz está escribiendo…" → burbuja
    end
    F-->>UI: respuestas (se deduplican por id)
```

Las respuestas llegan una por una conforme cada detective termina, como un chat de grupo real.

### Cómo nace un caso

```mermaid
flowchart LR
    A["new-case<br/>(solo admin)"] --> B["Claude Sonnet 5.5<br/>salida estructurada JSON"]
    B --> C{"¿Válido?<br/>4 sospechosos · 5-6 pistas<br/>3 detectives · 3 briefs"}
    C -- "no (1 reintento)" --> B
    C -- "sí" --> D[("cases<br/>público")]
    C -- "sí" --> E[("case_secrets<br/>ladrón · traidor · solución · briefs")]
    D --> F["generate-portraits.mjs<br/>gpt-image → webp 384px"]
    F --> G["Storage: portraits/<br/>{case_id}/{id}.webp"]
    G --> D
```

El director debe dejar el caso **resoluble**: la evidencia pública más los datos de los detectives honestos señalan a un solo ladrón, y el traidor inventa un dato que contradice una pista pública. Esa contradicción es la que lo delata.

## Modelo de datos

```mermaid
erDiagram
    cases ||--|| case_secrets : "tiene"
    cases ||--o{ games : "se juega en"
    games ||--o{ messages : "contiene"

    cases {
        uuid id PK
        text title
        text setting
        text intro
        jsonb victim "afectado y qué se robó"
        jsonb suspects "4, con image_url"
        jsonb evidence "5 a 6 pistas"
        jsonb teammates "3, con image_url"
        text status "ready o retired"
    }
    case_secrets {
        uuid case_id PK
        text culprit_suspect_id
        text traitor_teammate_id
        text solution
        jsonb briefs "conocimiento privado por detective"
    }
    games {
        uuid id PK
        uuid case_id FK
        uuid player_id "auth.uid()"
        text player_name
        timestamptz started_at
        timestamptz ended_at
        bool solved_culprit
        bool caught_traitor
        int score
    }
    messages {
        bigint id PK
        uuid game_id FK
        text author "player, narrator o t1 a t3"
        text content
    }
```

### Seguridad: la solución nunca llega al navegador

| Tabla | Quién puede leer | Por qué |
|---|---|---|
| `cases` | Cualquiera | Solo tiene la información pública del caso |
| `case_secrets` | **Nadie desde el navegador** (RLS activo, sin políticas) | Ladrón, traidor y briefs solo los lee el `service role` dentro de las Edge Functions |
| `games` | El dueño de la partida, o cualquiera si ya terminó | Las partidas terminadas alimentan el ranking |
| `messages` | Solo el dueño de la partida | Tu interrogatorio es privado |
| `leaderboard` (vista) | Cualquiera | Top 50 sin datos secretos |

Todas las escrituras pasan por Edge Functions que verifican el JWT del jugador. Las llaves de Anthropic viven como secrets de Supabase, nunca en el frontend.

## Qué usamos de Supabase

| Producto | Para qué |
|---|---|
| **Auth** | Login anónimo: se juega sin registrarse |
| **Database** | Casos, secretos, partidas, mensajes y ranking, con RLS |
| **Edge Functions** | `start-game`, `chat`, `accuse` y `new-case`, que orquestan a los modelos |
| **Realtime** | Los mensajes de los detectives llegan en vivo al chat |
| **Storage** | 42 retratos noir generados con IA (bucket público `portraits`) |

## Los roles de la IA

| Rol | Modelo | Qué hace |
|---|---|---|
| Director | `claude-sonnet-5-5` | Inventa el caso completo como JSON estructurado y elige en secreto al ladrón y al traidor |
| Detectives (x3) | `claude-haiku-5-5` | Responden en personaje, en 2 frases como máximo, con su conocimiento parcial; el traidor desvía la investigación |
| Confesión del traidor | `claude-haiku-5-5` | Una línea en personaje al ser desenmascarado |
| Retratos y escenas | OpenAI `gpt-image` | 42 retratos noir de 384 px y 3 animaciones en bucle (GIF convertido a WebP animado) |

**Tiempos medidos** en producción: chat a un detective ≈ 4 s, chat a los tres ≈ 5–7 s, generación de un caso nuevo ≈ 25 s (por eso los casos se generan antes y el juego arranca al instante).

## Estructura

```
app/
  page.tsx                 portada (demo animada, CTA, ranking)
  caso/[id]/page.tsx       pantalla de juego
components/
  landing/                 atmósfera noir, demo, ranking, toque navideño
  game/                    chat, expediente, tablero de evidencia, acusación, revelación
lib/game/
  types.ts                 contrato compartido frontend ↔ Edge Functions
  api.ts                   sesión anónima, invoke y suscripción Realtime
supabase/
  migrations/              esquema + RLS + vista leaderboard
  functions/               start-game · chat · accuse · new-case · _shared
scripts/
  generate-portraits.mjs   gpt-image → WebP → Supabase Storage
public/
  hero-noir.webp, demo/, anim/   imágenes y animaciones generadas
```

## Correrlo local

```bash
pnpm install
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
pnpm dev
```

Backend (proyecto de Supabase enlazado con el CLI):

```bash
supabase db push
supabase secrets set ANTHROPIC_API_KEY=...
supabase functions deploy start-game chat accuse new-case
# generar casos: POST /functions/v1/new-case con el service role
node scripts/generate-portraits.mjs   # retratos para casos nuevos
```

## Hecho en Supabase Builder Day

Construido en vivo el 10 de diciembre de 2026 en Ciudad de México, en el reto de 90 minutos. Todo el código se escribió durante el evento: el primer commit es de las 19:11 y la app quedó en producción hacia las 19:36.

```mermaid
timeline
    title Builder Day · 10 de diciembre de 2026 (CDMX)
    19:01 : Arranca el reto
    19:11 : create-next-app con Supabase
    19:15 : Esquema, RLS y contrato compartido
    19:23 : Edge Functions + pantalla de juego
    19:24 : Cambio de tema a robo navideño en CDMX
    19:27 : Portada animada en producción
    19:32 : 42 retratos y 3 animaciones con IA
```

El trabajo se repartió entre varios agentes de IA en paralelo (backend, portada, chat, expediente, revelación, deploy e imágenes), cada uno dueño de sus propios archivos y coordinados por el contrato de `lib/game/types.ts`.
