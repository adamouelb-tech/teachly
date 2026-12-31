# Teachly

Teachly es una app web de tutoría socrática. Acompaña al estudiante con preguntas guía y pistas progresivas, sin entregar la solución final.

## Requisitos

- Node.js 20.9 o superior
- Una API compatible con OpenAI Chat Completions

## Configuración

Copia `.env.example` a `.env.local` y configura estas variables, solo disponibles en el servidor:

```env
LLM_API_KEY=tu-clave
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=nombre-del-modelo
```

La clave no debe llevar el prefijo `NEXT_PUBLIC_`.

## Desarrollo

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Las sesiones se guardan en el almacenamiento local del navegador.

## Comprobaciones

```bash
npm run lint
npm run build
```
