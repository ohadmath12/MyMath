import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../public/trial/invitation.js',import.meta.url),'utf8');
class Element{constructor(tag){this.tag=tag;this.children=[]}replaceChildren(){this.children=[]}append(e){this.children.push(e)}}
const container=new Element('div'),window={};let requests=0;
vm.runInNewContext(source,{window,document:{getElementById:()=>container,createElement:t=>new Element(t)},location:{hash:''},URL,URLSearchParams,Intl,fetch:()=>{requests++;throw Error('not allowed')}});
window.showPersonalTrialPayment({amount_agorot:12000,payment_method:'cash',paid:false,payment_url:'https://pay.grow.link/stale'});
assert.equal(container.children.length,1);assert.match(container.children[0].textContent,/120/);assert.match(container.children[0].textContent,/במזומן/);assert.ok(!container.children[0].textContent.includes('אינו זמין'));
window.showPersonalTrialPayment({amount_agorot:12000,payment_method:'cash',paid:true});assert.match(container.children[0].textContent,/כבר תועד/);
window.showPersonalTrialPayment({amount_agorot:12000,payment_method:'grow',paid:false,payment_url:'https://pay.grow.link/fixture'});assert.equal(container.children[1].tag,'a');
assert.equal(requests,0);console.log('PASS: cash trial has no checkout, retains unpaid status, existing Grow flow preserved');
// Existing invitations retain their agreed amount and URL after public default changes.
for (const amount of [16000,15000,12000]) {
 window.showPersonalTrialPayment({amount_agorot:amount,payment_method:'grow',paid:false,payment_url:'https://pay.grow.link/saved-invitation'});
 assert.match(container.children[0].textContent,new RegExp(String(amount/100)));
 assert.equal(container.children[1].href,'https://pay.grow.link/saved-invitation');
}
assert.equal(requests,0);
console.log('PASS: existing personal invitations preserve 160/150/custom amount and saved URL without issuing a link');

const personalCheckout='https://ohad-lavon.com/forms/pay/#'+'1'.repeat(64);
for(const amount of [10000,15000]){
 for(const method of ['grow','cash']){
  const url=amount===10000?personalCheckout:'https://pay.grow.link/regular';
  window.showPersonalTrialPayment({amount_agorot:amount,duration_minutes:60,payment_method:method,payment_url:url});
  assert.match(container.children[0].textContent,new RegExp(String(amount/100)));
  if(method==='cash')assert.equal(container.children.length,1);
  else assert.equal(container.children[1].href,url);
 }
}
for(const url of [personalCheckout.replace('ohad-lavon.com','example.invalid'), personalCheckout.replace('pay/','pay/next'), personalCheckout+'0']){
 window.showPersonalTrialPayment({amount_agorot:10000,payment_method:'grow',payment_url:url});
 assert.equal(container.children.length,1);
}
assert.equal(requests,0);
