# SQLite

The app stores users and deployments in a local SQLite file.

From the `backend` directory, the default file is `vpn_deploy.sqlite`. Set `SQLITE_PATH` to use another path. Docker uses `/app/data/vpn_deploy.sqlite` on the `sqlite_data` volume.

TypeORM `synchronize` creates and updates `users` and `deployments` from the entities, in development and in production. An existing file is opened as-is and is not deleted.

If the parent directory of `SQLITE_PATH` is missing, the process creates it. If that directory cannot be created, startup fails and the log includes the path.

Backup by copying the file:

```bash
cp vpn_deploy.sqlite vpn_deploy.sqlite.bak
```
