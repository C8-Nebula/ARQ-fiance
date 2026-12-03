# ARQ Finance

ARQ Finance es un prototipo de un banco en línea, inspirado en un banco real. Por ahora, el proyecto usa **json-server** para simular el backend y la base de datos.

## Requisitos

- [Node.js](https://nodejs.org/)
- npm (se instala junto con Node.js)

## Instalación

Clona el repositorio y, desde la carpeta del proyecto, instala las dependencias:

```bash
npm install
```

## Iniciar el servidor

Puedes iniciar `json-server` con el script definido en `package.json`:

```bash
npm run api
```

O ejecutarlo directamente con `npx`:

```bash
npx json-server db.json --port 3000
```

El servidor estará disponible en `http://localhost:3000`.

## Endpoints disponibles

- `http://localhost:3000/users`
- `http://localhost:3000/accounts`
- `http://localhost:3000/transactions`