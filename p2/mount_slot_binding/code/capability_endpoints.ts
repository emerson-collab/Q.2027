import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { is_record, reject } from '../../shared/code/boundary.ts';

const context = { module: 'mount_slot_binding', operation: 'resolve_mount_slots' } as const;
const spec = new URL('../../mount/spec/', import.meta.url);

interface Endpoint {
  readonly ref: string;
  readonly value_type: string;
}

function module_projection(filename: string): Record<string, unknown> {
  const snapshot = JSON.parse(readFileSync(new URL('source-snapshot.json', spec), 'utf8')) as {
    contract_ref:string;archive_sha256:string;files: readonly { path: string; sha256: string }[];
  };
  if(snapshot.contract_ref!=="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140"||snapshot.archive_sha256!=="8f946fd8902e72397c80e85c61b2b2d58d6d6ccb6aff2645c3c8f5f733fc757f")return reject(context,'P2_ENDPOINT_SOURCE','P2 registered archive identity mismatch');
  const memberHashes:Record<string,string>={
    "01.MOUNT_SLOT_BINDING.yaml":"7350523e6c670f7e647e9ddd58a34efbd67d9863f0af5e3225c5c9b9d240ec9d",
    "02.DATA_DECLARATION_AND_GENERATION.yaml":"66edd3181231bd39e0f337579c564df044c4621dbdb3aeb799cef8d1f2fa4cd1",
    "03.UNIFIED_BIDIRECTIONAL_EXCHANGE.yaml":"819b016580b9e034190354ad954a20026e33f02d7d7836ad738f1505cc3ca2f6",
    "04.DATA_RECEPTION_AND_ACCESS.yaml":"f0e2286f58944519071b0bd4f5045e5481f850cbcb521091204131c094dd06a5"
  };
  const slot=snapshot.files.find(file=>file.path==="CONTRACT/"+filename&&file.sha256===memberHashes[filename]);
  if (!slot) return reject(context, 'P2_ENDPOINT_SOURCE', 'Missing pinned P2 module: ' + filename);
  const bytes = readFileSync(new URL(filename, spec));
  const blob = createHash('sha256').update(bytes).digest('hex');
  if (blob !== slot.sha256) return reject(context, 'P2_ENDPOINT_SOURCE', 'P2 module blob mismatch: ' + filename);
  const doc: unknown = parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    { uniqueKeys: true, maxAliasCount: 0 });
  if (!is_record(doc)) return reject(context, 'P2_ENDPOINT_SOURCE', 'Invalid pinned P2 module: ' + filename);
  return doc;
}

function read_endpoint(filename: string, root: 'mount_input_slots' | 'mount_output_slots'): Endpoint {
  const slots = module_projection(filename)[root];
  const entry = is_record(slots) ? slots.CAPABILITY : undefined;
  if (!is_record(entry) || entry.slot_ref !== `#/${root}/CAPABILITY`
      || typeof entry.value_type !== 'string' || !entry.value_type) {
    return reject(context, 'P2_ENDPOINT_SOURCE', `Missing exact CAPABILITY declaration in ${filename}`);
  }
  return Object.freeze({ ref: filename + entry.slot_ref, value_type: entry.value_type });
}

export function project_capability_endpoints() {
  const expose = read_endpoint('02.DATA_DECLARATION_AND_GENERATION.yaml', 'mount_input_slots');
  const consume = read_endpoint('04.DATA_RECEPTION_AND_ACCESS.yaml', 'mount_output_slots');
  const contract = module_projection('01.MOUNT_SLOT_BINDING.yaml').capability_endpoint_contract;
  const expose_step = is_record(contract) ? contract.expose_bindings : undefined;
  const consume_step = is_record(contract) ? contract.consume_bindings : undefined;

  if (!is_record(expose_step) || !Array.isArray(expose_step.hop_2)
      || expose_step.hop_2[1] !== expose.ref || expose_step.value_type !== expose.value_type
      || !is_record(consume_step) || !Array.isArray(consume_step.hop_1)
      || consume_step.hop_1[0] !== consume.ref || consume_step.value_type !== consume.value_type) {
    return reject(context, 'P2_ENDPOINT_SOURCE', 'M01 CAPABILITY hops disagree with the pinned M02/M04 declarations');
  }

  return Object.freeze({ expose, consume });
}
