import type { TransferSummary } from "@priemskiyyy/porter";
import { Index, Show } from "solid-js";

import { formatByteProgress } from "src/formatting/formatByteProgress";
import { formatTransferId } from "src/formatting/formatTransferId";
import { MAX_TRANSFER_ROWS } from "src/utils/constants/limits";

type TransferListProps = {
  transfers: TransferSummary[];
};

export const TransferList = (props: TransferListProps) => (
  <section class="transfers" aria-label="Porter transfers">
    <Show
      when={props.transfers.length > 0}
      fallback={<p class="transfers-empty">No transfers</p>}
    >
      <Show when={props.transfers.length > MAX_TRANSFER_ROWS}>
        <p class="note">
          Showing the newest {MAX_TRANSFER_ROWS} of {props.transfers.length}{" "}
          transfers
        </p>
      </Show>
      <table>
        <thead>
          <tr>
            <th scope="col">Transfer</th>
            <th scope="col">Storage</th>
            <th scope="col">Status</th>
            <th scope="col">Attempt</th>
            <th scope="col">Progress</th>
            <th scope="col">Effect</th>
            <th scope="col">Error</th>
          </tr>
        </thead>
        <tbody>
          <Index each={props.transfers.slice(-MAX_TRANSFER_ROWS)}>
            {(transfer) => (
              <tr>
                <td title={transfer().id}>{formatTransferId(transfer().id)}</td>
                <td>{transfer().storage.name}</td>
                <td class="transfer-status" data-status={transfer().status}>
                  {transfer().status}
                </td>
                <td>{transfer().attempt}</td>
                <td>{formatByteProgress(transfer().progress)}</td>
                <td>{transfer().effect}</td>
                <td class="transfer-error">{transfer().error?.code ?? ""}</td>
              </tr>
            )}
          </Index>
        </tbody>
      </table>
    </Show>
  </section>
);
