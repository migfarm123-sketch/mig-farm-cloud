// The browser opts in for this session. Logging out or revoking a session
// removes its subscription via the database foreign key.
export function validSubscription(sub){
  try{
    if(typeof sub?.endpoint!=='string'||sub.endpoint.length>1800)return false;
    const url=new URL(sub.endpoint);
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||url.pathname.length<2)return false;
    if(!/^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(url.hostname))return false;
    const {p256dh,auth}=sub.keys;
    return [p256dh,auth].every(s=>typeof s==='string'&&/^[\w-]{20,100}={0,2}$/.test(s))
      &&Buffer.from(auth,'base64url').length===16&&Buffer.from(p256dh,'base64url').length===65;
  }catch{return false}
}
export async function createPush(db,webpush){
  let keys=await db.prepare('SELECT * FROM notification_keys WHERE id=1').get();
  if(!keys){
    const pair=webpush.generateVAPIDKeys();
    await db.prepare('INSERT INTO notification_keys (id,public_key,private_key) VALUES (1,?,?) ON CONFLICT DO NOTHING').run(pair.publicKey,pair.privateKey);
    keys=await db.prepare('SELECT * FROM notification_keys WHERE id=1').get();
  }
  webpush.setVapidDetails('https://mig-farm-cloud-1g94.onrender.com/',keys.public_key,keys.private_key);
  async function save(sub,token,language){
    if(!validSubscription(sub))return false;
    const {p256dh,auth}=sub.keys;
    await db.prepare(`INSERT INTO browser_alerts (endpoint,session_hash,keys_json,language) VALUES (?,?,?,?)
      ON CONFLICT(endpoint) DO UPDATE SET session_hash=excluded.session_hash,keys_json=excluded.keys_json,language=excluded.language`)
      .run(sub.endpoint,token,JSON.stringify({p256dh,auth}),language==='en'?'en':'ar');
    return true;
  }
  async function send(events){
    const now=new Date().toISOString(),sent=new Set();
    for(const e of events){
      const rows=await db.prepare(`SELECT b.* FROM browser_alerts b JOIN sessions s ON s.token_hash=b.session_hash
        WHERE s.expires_at>? AND (EXISTS(SELECT 1 FROM platform_owners p WHERE p.user_id=s.user_id)
        OR EXISTS(SELECT 1 FROM memberships m WHERE m.user_id=s.user_id AND m.tenant_id=? AND (m.expires_at IS NULL OR m.expires_at>?)
        AND (m.role='owner' OR EXISTS(SELECT 1 FROM user_sites u WHERE u.tenant_id=m.tenant_id AND u.user_id=m.user_id AND u.site_id=?))))`)
        .all(now,e.tenantId,now,e.siteId);
      for(const row of rows){
        const group=e.siteId+':'+e.category+':'+row.endpoint;
        if(sent.has(group))continue;
        sent.add(group);
        const sub={endpoint:row.endpoint,keys:JSON.parse(row.keys_json)};
        if(!validSubscription(sub))continue;
        try{
          await webpush.sendNotification(sub,JSON.stringify({category:e.category,lang:row.language,id:e.id}),{TTL:120,urgency:'high',timeout:8000});
        }catch(error){
          if([404,410].includes(error.statusCode))await db.prepare('DELETE FROM browser_alerts WHERE endpoint=? AND session_hash=?').run(row.endpoint,row.session_hash);
        }
      }
    }
  }
  return {publicKey:keys.public_key,save,send};
}
