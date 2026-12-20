import { resolve } from 'node:path';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';
import { createXiaomaProvider } from './xiaoma-provider.mjs';
import { ensurePlatformOwner } from './bootstrap-owner.mjs';
import { createWatch, WATCH_MS } from './watch.mjs';
import { createPush } from './push.mjs';
import webpush from 'web-push';

const db=process.env.DATABASE_URL
  ? await (await import('./postgres-db.mjs')).openPostgresDatabase(process.env.DATABASE_URL)
  : openDatabase(resolve(process.env.MIG_DATABASE_PATH||'data/mig-farm-cloud.sqlite'));
if (process.env.MIG_BOOTSTRAP_OWNER_EMAIL||process.env.MIG_BOOTSTRAP_OWNER_PASSWORD||process.env.NODE_ENV==='production') {
  await ensurePlatformOwner(db,{
    email:process.env.MIG_BOOTSTRAP_OWNER_EMAIL,
    password:process.env.MIG_BOOTSTRAP_OWNER_PASSWORD
  });
}
const port=Number(process.env.PORT||8788);
const host=process.env.HOST||'127.0.0.1';
const provider=process.env.MIG_XIAOMA_APP_ID&&process.env.MIG_XIAOMA_APP_KEY
  ? createXiaomaProvider({
      appId:process.env.MIG_XIAOMA_APP_ID,appKey:process.env.MIG_XIAOMA_APP_KEY,
      allowCommands:process.env.MIG_XIAOMA_COMMANDS_ENABLED==='1',
      allowedDeviceIds:(process.env.MIG_XIAOMA_ALLOWED_DEVICE_IDS||'').split(',').map(id=>id.trim()).filter(Boolean)
    })
  : undefined;
const push=await createPush(db,webpush);
const watch=createWatch({db,provider,send:push.send});
await watch.setup();
const app=createApp({db,provider,secureCookies:process.env.MIG_COOKIE_SECURE!=='0',watch,push});
app.listen(port,host,()=>{
  console.log(`Mig Farm Cloud API listening on http://${host}:${port}`);
  const tick=()=>void watch.refresh().catch(()=>console.error('Greenhouse monitoring cycle failed'));
  tick();
  setInterval(tick,WATCH_MS).unref();
});
