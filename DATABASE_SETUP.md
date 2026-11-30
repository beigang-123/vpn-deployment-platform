# Database Setup

The application uses a local SQLite file. You do not install MySQL or any other database server.

## Local development

```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

On startup the backend opens `vpn_deploy.sqlite` in the backend working directory. TypeORM creates the `users` and `deployments` tables. If the file already exists, it is reused.

To put the file somewhere else, set `SQLITE_PATH` in `backend/.env`.

## Docker

`docker compose up` stores the database at `/app/data/vpn_deploy.sqlite` on the `sqlite_data` volume. The compose file does not start a database container.

## Backup and restore

Stop the backend, then copy the file.

```bash
cp backend/vpn_deploy.sqlite backend/vpn_deploy.sqlite.bak
```

Restore by copying the backup back to the same path, then start the backend.

## Reset

Stop the backend, move the file aside, and start again. TypeORM creates a new empty file.

```bash
cd backend
mv vpn_deploy.sqlite vpn_deploy.sqlite.bak
npm run start:dev
```
