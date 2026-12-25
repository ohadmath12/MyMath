import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const token='a'.repeat(64), config={pdfId:'original',expiresAt:'2099-01-01',view:'fixture',parent:'test'};
const iter=values=>{let i=0;return {hasNext:()=>i<values.length,next:()=>values[i++]}};
const folder=(id,children=[],trashed=false)=>({
 getId:()=>id,isTrashed:()=>trashed,getFoldersByName(name){if(name==='04 - מערכות ואוטומציות')return iter(children.filter(v=>v.isSystem));
 assert.equal(name,'MyTheMatix - מסמכים לחתימה אישית');return iter(children.filter(v=>!v.isSystem))},
 getFilesByName(name){assert.equal(name,'request-test.json');return iter([{getBlob:()=>({getDataAsString:()=>JSON.stringify(config)})}])}
});
const system=children=>Object.assign(folder('system',children),{isSystem:true});
const expected=folder('expected'), other=folder('different');
let root;
const file={getParents:()=>iter([expected]),isTrashed:()=>false,getMimeType:()=> 'pdf',getDescription:()=>''};
const env=vm.createContext({MimeType:{PDF:'pdf'},DriveApp:{getRootFolder:()=>root,getFileById:id=>{assert.equal(id,'original');return file}},checkoutHash_:()=> 'test'});
vm.runInContext(readFileSync('SignedAgreement.gs','utf8'),env);
for(const dirs of [[expected],[expected,system([])],[system([expected])],[expected,system([expected])]]){
 root=folder('home',dirs);assert.equal(env.readManualAgreement(token).view,'fixture');
}
for(const dirs of [[],[system([])],[expected,other],[system([expected,other])],[expected,system([other])],[system([expected]),system([])],[system([other])],[system([folder('expected',[],true)])]]){
 root=folder('home',dirs);assert.throws(()=>env.readManualAgreement(token),/invalid_request/);
}
assert.throws(()=>env.readManualAgreement('short'),/invalid_request/);
console.log('13 cases passed');
