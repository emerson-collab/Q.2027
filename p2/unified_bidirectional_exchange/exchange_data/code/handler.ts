import { is_record, reject, require_explicit_inputs } from '../../../shared/code/boundary.ts';
import { open_duplex_connection, notify_committed_set, fetch_current_set, notify_capability_publication, fetch_capability_publication } from '../../code/functions.ts';
/** Branch selection for the existing DuplexConnection. */
export function handler(request: unknown) {
  const context = { module: 'unified_bidirectional_exchange', operation: 'exchange_data' } as const;
  require_explicit_inputs(context, { request });
  if (!is_record(request)) return reject(context, 'INVALID_BRANCH', 'One declared branch required');
  switch (request.branch) {
    case 'CONNECT': return open_duplex_connection(request.local_endpoint, request.peer_endpoint, request.connection_port,
      request.peer_publication_store_key, request.peer_triad_store);
    case 'ANNOUNCE_COMMITTED_SET': return notify_committed_set(request.connection, request.realization_result);
    case 'FETCH_CURRENT_SET': return fetch_current_set(request.connection);
    case 'ANNOUNCE_CAPABILITY_PUBLICATION':
      return notify_capability_publication(request.connection, request.publication);
    case 'FETCH_CAPABILITY_PUBLICATION':
      return fetch_capability_publication(request.connection, request.selection);
    default: return reject(context, 'INVALID_BRANCH', 'Unknown V0140 exchange branch');
  }
}
