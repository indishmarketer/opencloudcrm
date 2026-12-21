import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonIds,comparisonRows} from '../src/lib/servers/comparison.ts';
import {productDocumentSchema} from '../src/lib/servers/directorySearch.ts';
const product=(id,patch={})=>productDocumentSchema.parse({id,name:'Example '+id,slug:'example-'+id,provider_id:id,provider_name:'Provider '+id,provider_slug:'provider-'+id,logo_url:null,category:'vps',summary:'',aliases:[],tags:[],vcpu:2,ram_gb:4,storage_gb:80,storage_type:'nvme',management:'self_managed',gpu_model:null,gpu_count:null,vram_gb:null,price:null,version:1,path:'/servers/plans/example/'+id,...patch});
test('comparison limits distinct valid products and aligns missing features across providers',()=>{
  assert.deepEqual(comparisonIds('1,1,2,bad,0,2147483648,3,4,5'),[1,2,3,4]);
  const rows=comparisonRows([product(1,{facts:[{label:'Root access',value:'Included'},{label:'Backups',value:'Weekly'}]}),product(2,{management:'managed',facts:[{label:'root access',value:'Not provided'},{label:'Control panel',value:'cPanel Solo'}]})]);
  assert.deepEqual(rows.find(r=>r.label==='Root access').values,['Included','Not provided']);
  assert.deepEqual(rows.find(r=>r.label==='Backups').values,['Weekly','Not specified']);
  assert.deepEqual(rows.find(r=>r.label==='Control panel').values,['Not specified','cPanel Solo']);
  assert.equal(rows.some(r=>r.label==='GPU'),false);
  assert.deepEqual(comparisonRows([product(3,{category:'gpu',gpu_model:'Example GPU',gpu_count:2,vram_gb:24}),product(1)]).find(r=>r.label==='GPU').values,['2 × Example GPU','Not listed']);
});
