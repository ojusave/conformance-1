import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { amepEvidenceClient, statementSettings } from './src/extension.mjs';
import { Gateway } from './src/gateway.mjs';
import { keySetFromJwks } from './src/keys.mjs';

const server = new URL(process.argv[2]);
assert.equal(server.hostname, 'localhost');
const reads = [];
const client = new Client({name:'amep-663-local',version:'1.0.0'}, {
  extensions: [amepEvidenceClient()],
  versionNegotiation: { mode: process.env.MCP_CONFORMANCE_PROTOCOL_VERSION === '2025-11-25' ? 'legacy' : { pin: '2026-07-28' } }
});
const transport = new StreamableHTTPClientTransport(server);
try {
  await client.connect(transport);
  const settings = statementSettings(client);
  assert.equal(settings.revision, '0.6');
  const keyUrl = new URL(settings.keys);
  // Test-only adaptation: pin observer keys from this same loopback fixture.
  assert.equal(keyUrl.origin, server.origin);
  assert.equal(keyUrl.pathname, '/keys');
  const response = await fetch(keyUrl, {redirect:'error'});
  assert.ok(response.ok);
  const gateway = new Gateway(client, keySetFromJwks(await response.json()));
  const readResource = client.readResource.bind(client);
  client.readResource = async params => {
    try {
      const result = await readResource(params);
      reads.push({uri:params.uri,result:'call statement returned'});
      return result;
    } catch (error) {
      reads.push({uri:params.uri,code:error.code,message:error.message});
      throw error;
    }
  };
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(t=>t.name), ['issue_ticket','issue_pass','issue_permit']);
  for(const {name} of tools) {
    let caller;
    try {
      const result = await gateway.call(name, {}, {action:'saas.update',resource:'tickets:issue/4821',effect:'write_shared'});
      caller = {resolved:true,result};
    } catch (error) {
      caller = {resolved:false,name:error.name,message:error.message};
    }
    console.log(JSON.stringify({tool:name,caller,outcome:gateway.outcome(gateway.lastInvocationId),read:reads.at(-1)}));
    assert.equal(reads.length, tools.findIndex(t=>t.name===name)+1);
    assert.equal(reads.at(-1).uri,settings.receiptRecovery.replace('{invocation}', encodeURIComponent(gateway.lastInvocationId)));
  }
} finally {
  await client.close();
}
