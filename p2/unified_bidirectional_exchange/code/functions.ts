import { KeyObject } from 'node:crypto';
import { local_publication_notice, validate_identity, verify_peer_delivery,
  type PublicationIdentity, type PublicationRecord } from '../../data_declaration_and_generation/code/publication.ts';
import { blocked, is_record, require_explicit_inputs } from '../../shared/code/boundary.ts';
import { ensure, exactSet, copySet, type SetValue, type EncodingPort } from '../../shared/code/technical.ts';
import { committedValue, verify_commit_evidence, type TriadStore } from '../../data_declaration_and_generation/code/triad_boundary.ts';
import { SET_CONNECTIONS, check_set_connection } from '../../shared/code/connections.ts';
const context = { module: 'unified_bidirectional_exchange', operation: 'exchange_data' } as const;
/** Explicit external transport dependency; no protocol, endpoint instances or runtime. */
export interface DuplexPort {
  endpointKey(endpoint: unknown): string;
  open(local: unknown, peer: unknown): {
    local: string; peer: string;
    send(set: SetValue): unknown;
    fetch(): unknown;
    sendPublication?(notice: PublicationIdentity): unknown;
    fetchPublication?(selection: PublicationIdentity): unknown;
  };
}
export interface Connection { readonly local: string; readonly peer: string }
type Session = ReturnType<DuplexPort['open']>;
type PeerTriadStore = Pick<TriadStore, 'provider_domain_ref' | 'current' | 'encoding'>;
const connections = new WeakMap<object, { live: Session; admitted: Readonly<Session>; peer_store_key?: KeyObject;
  peer_triad_store?: { current: PeerTriadStore['current']; encoding: EncodingPort } }>();
export interface Received { readonly value: SetValue }
const received = new WeakMap<object, { value: SetValue; selected: SetValue; peer: string; encoding: EncodingPort }>();
export function receivedValue(token: unknown, ctx: import('../../shared/code/boundary.ts').OperationContext) {
  const found = typeof token === 'object' && token !== null ? received.get(token) : undefined;
  ensure(found, 'RECEIVED_SLOT', 'Only M03 INBOUND_RECEIVED_SET may populate M04 RECEIVED_TRIAD', ctx);
  return { ...found, value: copySet(found.value), selected: copySet(found.selected) };
}
function session(connection: unknown) {
  require_explicit_inputs(context, { connection });
  const found = typeof connection === 'object' && connection !== null ? connections.get(connection) : undefined;
  if (!found) return blocked(context, 'Verified CONNECTION Slot provenance and DuplexConnection adapter required');
  ensure(found.live.local === found.admitted.local && found.live.peer === found.admitted.peer
    && found.live.send === found.admitted.send && found.live.fetch === found.admitted.fetch
    && found.live.sendPublication === found.admitted.sendPublication && found.live.fetchPublication === found.admitted.fetchPublication,
    'CONNECTION_CHANGED', 'CONNECTION endpoints and both directions must remain the admitted session', context);
  return found.admitted;
}
export function open_duplex_connection(local_endpoint: unknown, peer_endpoint: unknown, connection_port: unknown,
  configured_peer_store_key?: unknown, configured_peer_triad_store?: unknown): Connection {
  require_explicit_inputs(context, { local_endpoint, peer_endpoint, connection_port });
  ensure(local_endpoint !== peer_endpoint, 'ENDPOINTS_NOT_DISTINCT', 'Distinct endpoints required', context);
  if (!is_record(connection_port) || typeof connection_port.endpointKey !== 'function' || typeof connection_port.open !== 'function') return blocked(context, 'EndpointRef identity and DuplexConnectionPort adapter required');
  const port = connection_port as unknown as DuplexPort;
  const local = port.endpointKey(local_endpoint), peer = port.endpointKey(peer_endpoint);
  ensure(typeof local === 'string' && local.length && typeof peer === 'string' && peer.length && local !== peer, 'ENDPOINTS_NOT_DISTINCT', 'Valid distinct resolved endpoint identities required', context);
  const duplex = port.open(local_endpoint, peer_endpoint);
  ensure(duplex && duplex.local === local && duplex.peer === peer && typeof duplex.send === 'function' && typeof duplex.fetch === 'function', 'NOT_DUPLEX', 'Open result must support both directions for exact endpoints', context);
  const connection = Object.freeze({ local, peer });
  ensure(configured_peer_store_key === undefined || configured_peer_store_key instanceof KeyObject
    && configured_peer_store_key.type === 'public' && configured_peer_store_key.asymmetricKeyType === 'ed25519',
  'PUBLICATION_PEER_KEY', 'An independently provisioned Provider Store public key is required', context);
  const triad = configured_peer_triad_store as PeerTriadStore | undefined;
  if (triad !== undefined) {
    ensure(is_record(triad) && triad.provider_domain_ref === peer && typeof triad.current === 'function'
      && typeof triad.encoding?.decode === 'function', 'TRIAD_PEER_AUTHORITY',
    'Connection requires the independently configured owning peer Store and triad codec', context);
  }
  const admitted = Object.freeze({ local, peer, send: duplex.send, fetch: duplex.fetch,
    ...(duplex.sendPublication ? { sendPublication: duplex.sendPublication } : {}),
    ...(duplex.fetchPublication ? { fetchPublication: duplex.fetchPublication } : {}),
  });
  connections.set(connection, { live: duplex, admitted,
    ...(configured_peer_store_key ? { peer_store_key: configured_peer_store_key } : {}),
    ...(triad?.encoding ? { peer_triad_store: { current: triad.current.bind(triad), encoding: triad.encoding } } : {}),
  });
  session(connection); return connection;
}
export function notify_committed_set(connection: unknown, realization_result: unknown) {
  require_explicit_inputs(context, { connection, realization_result });
  const duplex = session(connection);
  const { value } = committedValue(realization_result);
  const edge = SET_CONNECTIONS[0]!; check_set_connection(edge.from_slot_ref, edge.to_slot_ref, edge.value_type);
  ensure(value.committed_set_evidence.provider_domain_ref === duplex.local,
    'NOTICE_SOURCE', 'Committed set must originate at the connection local endpoint', context);
  const receipt = duplex.send.call(connections.get(connection as object)!.live, copySet(value));
  session(connection);
  ensure(receipt !== undefined && receipt !== null && receipt !== false, 'SEND_FAILED', 'Transport must return a send receipt', context);
  // Receipt remains a transport result, with no remote-consumed or active-set claim.
  return Object.freeze({ transport_receipt: receipt });
}
export function fetch_current_set(connection: unknown): Received {
  const duplex = session(connection);
  const admitted = connections.get(connection as object)!;
  const delivery = duplex.fetch.call(admitted.live);
  session(connection);
  let snapshot: unknown;
  try { snapshot = is_record(delivery) && structuredClone(delivery.value); }
  catch { return blocked(context, 'UNCOMMITTED_SET: FETCH requires a value containing the Provider commit evidence'); }
  verify_commit_evidence(snapshot, duplex.peer, context);
  const store = admitted.peer_triad_store;
  ensure(store, 'TRIAD_PEER_AUTHORITY', 'FETCH requires an independently configured owning peer Store', context);
  let current: SetValue | undefined;
  try { current = store.current(); }
  catch { return blocked(context, 'TRIAD_PEER_AUTHORITY_UNAVAILABLE: owning peer Store Current could not be read'); }
  session(connection);
  ensure(current, 'NO_CURRENT_COMMIT', 'FETCH requires a current complete committed set', context);
  verify_commit_evidence(current, duplex.peer, context);
  exactSet(snapshot, current, context);
  const edge = SET_CONNECTIONS[1]!; check_set_connection(edge.from_slot_ref, edge.to_slot_ref, edge.value_type);
  const token = Object.freeze({ value: copySet(snapshot) });
  received.set(token, { value: snapshot, selected: copySet(current), peer: duplex.peer, encoding: store.encoding });
  return token;
}

const received_publications = new WeakMap<object, PublicationRecord>();

export function received_publication(token: unknown, ctx: import('../../shared/code/boundary.ts').OperationContext): PublicationRecord {
  const result = typeof token === 'object' && token !== null ? received_publications.get(token) : undefined;
  ensure(result, 'PUBLICATION_RECEIVED_SLOT', 'Only the exact verified M03 received Publication can be consumed', ctx);
  return result;
}

export async function notify_capability_publication(connection: unknown, result: unknown) {
  const duplex = session(connection);
  if (typeof duplex.sendPublication !== 'function') return blocked(context, 'M03 PUBLICATION_SEND_UNAVAILABLE: existing duplex session has no publication branch');
  validate_identity(result, context);
  const notice = await local_publication_notice(result, duplex.local, context);
  const receipt = await duplex.sendPublication.call(connections.get(connection as object)!.live, notice);
  session(connection);
  ensure(receipt !== undefined && receipt !== null && receipt !== false, 'PUBLICATION_SEND', 'Publication notice send failed', context);
  return Object.freeze({ transport_receipt: receipt });
}

export async function fetch_capability_publication(connection: unknown, input: unknown) {
  const duplex = session(connection);
  const authenticated = connections.get(connection as object)!;
  if (!authenticated.peer_store_key || typeof duplex.fetchPublication !== 'function') {
    return blocked(context, 'M03 PUBLICATION_PEER_SOURCE_UNVERIFIED: existing duplex session needs the independent peer Store key and publication branch');
  }
  validate_identity(input, context);
  const selection = { ...input };
  ensure(selection.provider_domain_ref === duplex.peer, 'PUBLICATION_PEER', 'Selected Provider must own this connected peer', context);
  const delivery = await duplex.fetchPublication.call(authenticated.live, Object.freeze({ ...selection }));
  session(connection);
  const record = verify_peer_delivery(delivery, selection, authenticated.peer_store_key, context);
  const token = Object.freeze({ identity: Object.freeze(selection) });
  received_publications.set(token, record);
  return token;
}
