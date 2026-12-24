// Moderare:  node admin.mjs                 raportări
//            node admin.mjs profile          profiluri
//            node admin.mjs sterge ID        șterge profilul
//            node admin.mjs interzice ID     șterge profilul și blochează pseudonimul
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(process.env.DB||'semnal.db');db.exec('PRAGMA foreign_keys=ON');
const [cmd,arg]=process.argv.slice(2),id=Number(arg);
if(cmd==='sterge'||cmd==='interzice'){const u=db.prepare('SELECT nick,nk FROM u WHERE id=?').get(id);if(!u){console.error('Profil inexistent');process.exit(1)}
  if(cmd==='interzice')db.prepare('INSERT OR IGNORE INTO ban VALUES(?)').run(u.nk);db.prepare('DELETE FROM u WHERE id=?').run(id);console.log('Gata:',u.nick)}
else if(cmd==='profile')console.table(db.prepare('SELECT id,nick,seen FROM u ORDER BY id').all());
else console.table(db.prepare('SELECT * FROM rep ORDER BY t DESC').all());
