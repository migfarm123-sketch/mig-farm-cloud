import { resolve } from 'node:path';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';
import { createXiaomaProvider } from './xiaoma-provider.mjs';

const db=openDatabase(resolve(process.env.MIG_DATABASE_PATH||'data/mig-farm-cloud.sqlite'));
const port=Number(process.env.PORT||8788);
const host=process.env.HOST||'127.0.0.1';
const provider=process.env.MIG_XIAOMA_APP_ID&&process.env.MIG_XIAOMA_APP_KEY
  ? createXiaomaProvider({
      appId:process.env.MIG_XIAOMA_APP_ID,appKey:process.env.MIG_XIAOMA_APP_KEY,
      allowCommands:process.env.MIG_XIAOMA_COMMANDS_ENABLED==='1',
      allowedDeviceIds:(process.env.MIG_XIAOMA_ALLOWED_DEVICE_IDS||'').split(',').map(id=>id.trim()).filter(Boolean)
    })
  : undefined;
const app=createApp({db,provider,secureCookies:process.env.MIG_COOKIE_SECURE!=='0'});
app.listen(port,host,()=>console.log(`Mig Farm Cloud API listening on http://${host}:${port}`));
