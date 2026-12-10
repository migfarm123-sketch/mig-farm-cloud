import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { ensurePlatformOwner } from '../src/bootstrap-owner.mjs';
import { verifyPassword } from '../src/security.mjs';

test('temporary database creates one owner from server secrets and never resets an existing owner',()=>{
  const db=openDatabase();
  try {
    assert.throws(()=>ensurePlatformOwner(db,{}),/MIG_BOOTSTRAP_OWNER_EMAIL/);
    assert.throws(()=>ensurePlatformOwner(db,{email:'owner@example.test',password:'short'}),/MIG_BOOTSTRAP_OWNER_PASSWORD/);
    assert.equal(ensurePlatformOwner(db,{email:'Owner@Example.test',password:'strong owner password 123'}),true);
    const owner=db.prepare('SELECT users.email,users.password_hash FROM platform_owners JOIN users ON users.id=platform_owners.user_id').get();
    assert.equal(owner.email,'owner@example.test');
    assert.equal(verifyPassword('strong owner password 123',owner.password_hash),true);
    assert.equal(ensurePlatformOwner(db,{email:'another@example.test',password:'different password 123'}),false);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM platform_owners').get().count,1);
  } finally {db.close()}
});
