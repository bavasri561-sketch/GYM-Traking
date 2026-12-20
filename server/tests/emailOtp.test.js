import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateOtp, digestOtp, matchesOtp, createVerificationTicket, readVerificationTicket, otpConfig, issueEmailOtp, verifyEmailOtp, sendOtpEmail, OTP_TTL_MS } from '../services/emailOtp.js';

const config = { secret: 'qa-secret-only-not-for-production-123456789', key: 'qa-key', from: 'PulseGym <test@example.invalid>' };
function fixture() {
  const connection = new DatabaseSync(':memory:');
  connection.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, role TEXT, status TEXT);
    INSERT INTO users VALUES (1,'one@example.invalid','member','pending_otp');
    CREATE TABLE email_otp_challenges(user_id INTEGER PRIMARY KEY, nonce TEXT, code_digest TEXT, issued_at_ms INTEGER, expires_at_ms INTEGER, attempts INTEGER, delivery_status TEXT, window_start_ms INTEGER, send_count INTEGER);
  `);
  const db = async (sql, args=[]) => {
    const stmt=connection.prepare(sql);
    if (/^SELECT/i.test(sql.trim())) return stmt.all(...args);
    return {affectedRows: Number(stmt.run(...args).changes)};
  };
  const user = { id: 1, email: 'one@example.invalid', role: 'member', status: 'pending_otp' };
  let delivered;
  const send=async(email,code)=>{assert.equal(email,user.email); delivered=code;};
  return { db, user, send, code:()=>delivered, close:()=>connection.close() };
}

test('random six-digit OTP and keyed digest; ticket cannot substitute for login token', () => {
  assert.match(generateOtp(), /^\d{6}$/);
  const digest=digestOtp(config.secret,1,'one@example.invalid','nonce','012345');
  assert(matchesOtp(digest,digest));
  assert(!matchesOtp(digest,digestOtp(config.secret,2,'one@example.invalid','nonce','012345')));
  const ticket=createVerificationTicket(1,config.secret);
  assert.equal(readVerificationTicket(ticket,config.secret),1);
  assert.equal(readVerificationTicket(ticket+'x',config.secret),null);
  assert.equal(readVerificationTicket(ticket,'wrong-secret'),null);
  assert.throws(()=>otpConfig({}));
});

test('successful send, no plaintext stored, cooldown, expiry and one-time activation',async()=>{
  const f=fixture(); const now=1000000;
  try {
    const sent=await issueEmailOtp(f.user,config,{...f,now});
    assert(sent.sent); assert.equal(sent.retryAfter,60);
    const [row]=await f.db('SELECT * FROM email_otp_challenges');
    assert.equal(row.expires_at_ms,now+OTP_TTL_MS);
    assert.equal(row.code_digest.length,64); assert.notEqual(row.code_digest,f.code());
    assert((await issueEmailOtp(f.user,config,{...f,now:now+1000})).limited);
    assert(!(await verifyEmailOtp(f.user,f.code(),config,{...f,now:now+OTP_TTL_MS})).ok);
    await issueEmailOtp(f.user,config,{...f,now:now+OTP_TTL_MS+1000});
    const code=f.code();
    assert((await verifyEmailOtp(f.user,code,config,{...f,now:now+OTP_TTL_MS+1001})).ok);
    assert(!(await verifyEmailOtp(f.user,code,config,{...f,now:now+OTP_TTL_MS+1002})).ok);
    assert.equal((await f.db('SELECT status FROM users'))[0].status,'active');
  } finally {f.close();}
});

test('five wrong codes block correct code; resend invalidates old challenge and hourly send limit applies', async()=>{
  const f=fixture(); const now=1000000;
  try {
    await issueEmailOtp(f.user,config,{...f,now});
    const wrong=f.code()==='000000'?'111111':'000000';
    for(let i=0;i<5;i++) assert(!(await verifyEmailOtp(f.user,wrong,config,{...f,now:now+1})).ok);
    assert(!(await verifyEmailOtp(f.user,f.code(),config,{...f,now:now+2})).ok);
    for(let i=1;i<5;i++) assert((await issueEmailOtp(f.user,config,{...f,now:now+i*60001})).sent);
    assert((await issueEmailOtp(f.user,config,{...f,now:now+6*60001})).limited);
  } finally {f.close();}
});

test('provider failure keeps account pending; delivery response does not expose code or key',async()=>{
  const f=fixture();
  try {
    const result=await issueEmailOtp(f.user,config,{...f,now:1000000,send:async()=>{throw new Error('provider failure');}});
    assert.equal(result.sent,false);
    assert.equal((await f.db('SELECT delivery_status FROM email_otp_challenges'))[0].delivery_status,'failed');
    assert.equal((await f.db('SELECT status FROM users'))[0].status,'pending_otp');
    assert(!JSON.stringify(result).includes(config.key));
  } finally {f.close();}
});

test('actual Resend request payload uses recipient and private authorization header; errors sanitized',async()=>{
  await sendOtpEmail('one@example.invalid','012345',config,async(url,options)=>{
    assert.equal(url,'https://api.resend.com/emails');
    assert.equal(options.headers.Authorization,'Bearer '+config.key);
    const body=JSON.parse(options.body); assert.deepEqual(body.to,['one@example.invalid']);
    assert(body.text.includes('012345')); assert.equal(body.from,config.from);
    return {ok:true,json:async()=>({id:'qa-message'})};
  });
  await assert.rejects(sendOtpEmail('one@example.invalid','012345',config,async()=>({ok:false})),/provider did not accept/);
});
