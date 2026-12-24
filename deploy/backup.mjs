// Copie consistentă a bazei: DB=/cale/semnal.db node deploy/backup.mjs /cale/copii
import {DatabaseSync} from 'node:sqlite';
const out=`${process.argv[2]||'.'}/semnal-${new Date().toISOString().slice(0,19).replaceAll(':','')}.db`;
new DatabaseSync(process.env.DB||'semnal.db').prepare('VACUUM INTO ?').run(out);console.log(out);
