import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('retiring pricing cancels outstanding work and preserves catalog records',async()=>{
  const db=new PGlite();
  try {
    for(const name of ['238_server_catalog.sql','239_server_pricing_imports.sql'])await db.exec(await fs.readFile(new URL(`../scripts/migrations/${name}`,import.meta.url),'utf8'));
    await db.exec(`INSERT INTO server_providers(name,slug,description,status) VALUES('Fixture','fixture','Keep this provider','draft');
      INSERT INTO server_price_sources(provider_id,name,adapter,endpoint_url,pricing_url,enabled,auto_apply,notify_email) VALUES(1,'Retired source','normalized_json','https://example.com/feed','https://example.com/price',true,true,true);
      INSERT INTO server_import_runs(source_id,source_version,status) VALUES(1,1,'queued');
      INSERT INTO server_import_candidates(source_id,run_id,source_version,external_id,kind,reasons,fetched_at) VALUES(1,1,1,'item','missing','[]',now());
      CREATE TABLE system_alerts(kind TEXT,resolved_at TIMESTAMPTZ,resolved_by TEXT);
      INSERT INTO system_alerts(kind) VALUES('server_pricing'),('other');`);
    await db.exec(await fs.readFile(new URL('../scripts/migrations/244_retire_server_pricing_imports.sql',import.meta.url),'utf8'));
    const source=(await db.query('SELECT enabled,auto_apply,notify_email FROM server_price_sources')).rows[0];
    assert.deepEqual(source,{enabled:false,auto_apply:false,notify_email:false});
    assert.equal((await db.query('SELECT status FROM server_import_runs')).rows[0].status,'cancelled');
    assert.equal((await db.query('SELECT status FROM server_import_candidates')).rows[0].status,'superseded');
    assert.equal((await db.query('SELECT description FROM server_providers')).rows[0].description,'Keep this provider');
    assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_trigger WHERE tgname='server_manual_price_protection'")).rows[0].n,0);
    const alerts=(await db.query('SELECT kind,resolved_at FROM system_alerts ORDER BY kind')).rows;
    assert.equal(alerts[0].resolved_at,null);assert.ok(alerts[1].resolved_at);
  } finally {await db.close();}
});

test('retired importer has no runtime routes, scheduler calls or MCP tools',async()=>{
  for(const path of ['src/app/api/cron/server-pricing/route.ts','src/app/api/console/servers/imports/route.ts','src/lib/servers/imports.ts','src/lib/servers/adapters.ts'])await assert.rejects(fs.access(new URL('../'+path,import.meta.url)));
  for(const path of ['scripts/cron/scheduler.sh','scripts/cron/run-once.sh','src/lib/systemAlerts.ts'])assert.doesNotMatch(await fs.readFile(new URL('../'+path,import.meta.url),'utf8'),/server-pricing|sweepServerImportAlerts/);
  const {createServerMcpTools}=await import('../scripts/mcp/servers.mjs');
  assert.ok(!createServerMcpTools(async()=>({})).some(tool=>/pricing_import|pricing_connection|offer_mapping|review_server_price/.test(tool.name)));
});
