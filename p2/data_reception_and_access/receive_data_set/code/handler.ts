import { is_record, reject, require_explicit_inputs } from '../../../shared/code/boundary.ts';
import { verify_complete_set, activate_verified_set, consume_verified_set } from '../../code/functions.ts';
export function handler(request: unknown, consume_mount_bindings: unknown, received_triad: unknown) {
  const context = { module: 'data_reception_and_access', operation: 'receive_data_set' } as const;
  require_explicit_inputs(context, { request, consume_mount_bindings, received_triad });
  if (!is_record(request)) return reject(context, 'MISSING_EXPLICIT_INPUT', 'ReceiveDataSetRequest members required');
  require_explicit_inputs(context, { expected_peer: request.expected_peer, store: request.store, consumption_inputs: request.consumption_inputs });
  const verified_set = verify_complete_set(received_triad, request.expected_peer);
  const active_set_ref = activate_verified_set(verified_set, request.store);
  const data_bindings = consume_verified_set(active_set_ref, request.consumption_inputs, consume_mount_bindings);
  return { active_set_ref, data_bindings };
}
