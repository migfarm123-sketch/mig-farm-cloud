import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { hashPassword, uid } from '../src/security.mjs';

test('customer password reset is isolated and invalidates active sessions',async t=>{
  const db=openDatabase(),app=createApp({db,secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));db.close()});
  const base=`http://127.0.0.1:${app.address().port}`;
  const request=async(path,cookie,body,origin=base)=>{
    const res=await fetch(base+path,{
      method:body?'POST':'GET',headers:{Cookie:cookie||'',Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    return {status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  };
  const at=new Date().toISOString(),tenant=uid(),other=uid(),farm=uid(),site=uid();
  const currentPassword=uid(),originalPassword=uid(),newPassword=uid();
  const originalHash=hashPassword(originalPassword);
  for(const id of [tenant,other])db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(id,'Test',at);
  db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(farm,tenant,'Farm',at);
  for(const id of [site,uid()])db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(id,tenant,farm,id,at);
  const ids={};
  for(const [name,role] of Object.entries({admin:'worker',customer:'worker',support:'support',manager:'owner',shared:'viewer',expired:'engineer',anotherAdmin:'viewer'})){
    const id=ids[name]=uid();
    db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(id,name.toLowerCase()+'@example.test',name==='admin'?hashPassword(currentPassword):originalHash,at);
    db.prepare('INSERT INTO memberships (tenant_id,user_id,role,expires_at) VALUES (?,?,?,?)').run(tenant,id,role,name==='expired'?'2000-01-01T00:00:00Z':null);
  }
  for(const id of [ids.admin,ids.anotherAdmin])db.prepare('INSERT INTO platform_owners (user_id,created_at) VALUES (?,?)').run(id,at);
  db.prepare('INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,?)').run(other,ids.shared,'worker');
  db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenant,ids.customer,site);
  const login=(name,password)=>request('/api/login',null,{email:name+'@example.test',password});
  const admin=(await login('admin',currentPassword)).cookie;
  const first=(await login('customer',originalPassword)).cookie,second=(await login('customer',originalPassword)).cookie;
  assert.ok(admin&&first&&second&&first!==second);
  const root=`/api/tenants/${tenant}`;
  const reset=`${root}/users/${ids.customer}/reset-password`;
  const body={currentPassword,newPassword};
  await t.test('only the platform owner can reset a single eligible account in the selected customer',async()=>{
    const list=await request(root+'/users',admin);
    assert.deepEqual(list.body.users.filter(u=>u.canResetPassword).map(u=>u.id),[ids.customer]);
    assert.ok(!JSON.stringify(list.body).includes(originalHash));
    assert.equal((await request(reset,null,body)).status,401);
    for(const name of ['customer','manager']){
      const {cookie}=await login(name,originalPassword);
      assert.equal((await request(reset,cookie,{currentPassword:originalPassword,newPassword})).status,403);
    }
    assert.equal((await request(reset,admin,body,'https://elsewhere.example')).status,403);
    assert.equal((await request(reset.replace(tenant,other),admin,body)).status,404);
    for(const [name,id] of Object.entries(ids)){
      if(name!=='customer')assert.equal((await request(reset.replace(ids.customer,id),admin,body)).status,404);
    }
  });
  await t.test('failed confirmations and reused passwords leave sessions and credentials untouched',async()=>{
    for(const [values,error] of [
      [{newPassword},'INVALID_PASSWORD'],[{currentPassword:'wrong',newPassword},'INVALID_PASSWORD'],
      [{currentPassword,newPassword:'short'},'WEAK_PASSWORD'],[{currentPassword,newPassword:' '.repeat(12)},'WEAK_PASSWORD'],
      [{currentPassword,newPassword:currentPassword},'CHOOSE_DIFFERENT_PASSWORD'],
      [{currentPassword,newPassword:originalPassword},'CHOOSE_DIFFERENT_PASSWORD']
    ])assert.equal((await request(reset,admin,values)).body.error,error);
    assert.equal((await request('/api/me',first)).status,200);
    assert.equal(db.prepare('SELECT password_hash FROM users WHERE id=?').get(ids.customer).password_hash,originalHash);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM audit_events').get().n,0);
  });
  await t.test('the new password works, old sessions expire, site assignments stay intact and audit contains no secrets',async()=>{
    const result=await request(reset,admin,body);
    assert.equal(result.status,200);
    assert.deepEqual(result.body,{ok:true});
    for(const cookie of [first,second])assert.equal((await request('/api/me',cookie)).status,401);
    assert.equal((await request('/api/me',admin)).status,200);
    assert.equal((await login('customer',originalPassword)).status,401);
    const fresh=await login('customer',newPassword);
    assert.equal(fresh.status,200);
    assert.deepEqual((await request(root+'/sites',fresh.cookie)).body.sites.map(s=>s.id),[site]);
    assert.equal((await request('/api/me',fresh.cookie)).body.memberships[0].role,'worker');
    const events=(await request(root+'/audit',admin)).body.events;
    assert.equal(events.length,1);
    assert.equal(events[0].action,'user.password.reset');
    assert.equal(events[0].actor_user_id,ids.admin);
    assert.equal(events[0].target_id,ids.customer);
    for(const secret of [originalPassword,currentPassword,newPassword,'scrypt$'])assert.ok(!JSON.stringify(events).includes(secret));
  });
});

test('Arabic and English user lists expose the reset action only to the platform owner for eligible accounts',()=>{
  const ui=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  const language={current:'ar'};
  const {state,usersView}=runInNewContext(ui.split('\nboot();')[0]+'\n;({state,usersView})',{
    window:{addEventListener(){},migFarmLanguage:language},document:{addEventListener(){}}
  });
  state.me={platformOwner:true,id:'admin'};
  state.users=['customer','other'].map(id=>({id,email:id+'@example.test',role:'worker',siteIds:[],canResetPassword:id==='customer'}));
  assert.match(usersView(),/data-reset-password="customer"[^>]*>إعادة تعيين كلمة المرور/);
  assert.doesNotMatch(usersView(),/data-reset-password="other"/);
  language.current='en';
  assert.match(usersView(),/data-reset-password="customer"[^>]*>Reset password/);
  state.me.platformOwner=false;
  assert.doesNotMatch(usersView(),/data-reset-password/);
});
