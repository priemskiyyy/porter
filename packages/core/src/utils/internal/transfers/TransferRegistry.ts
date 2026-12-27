import type { Transfer } from "src/types/Transfer";
import { freezeList } from "src/utils/common/freezeList";
import { ValueStore } from "src/utils/common/ValueStore";
import { ENDED_STATUSES } from "src/utils/constants/states";

const hasEnded = (transfer: Transfer) =>
  ENDED_STATUSES[transfer.state.get().status];

// Every running transfer and the ended ones that ended last, in the order they
// were written: an application lists its uploads without keeping handles
// itself, and a row keeps its place when its transfer ends.
export class TransferRegistry {
  #history: number;
  #onChange: () => void;
  #store = new ValueStore<Transfer[]>(freezeList([]));
  #ended: Transfer[] = [];

  constructor({
    history,
    onChange,
  }: {
    history: number;
    onChange: () => void;
  }) {
    this.#history = history;
    this.#onChange = onChange;
  }

  transfers = this.#store.observable;

  add = (transfer: Transfer) => {
    this.#store.set(freezeList([...this.#store.get(), transfer]));
    this.#onChange();

    // A listener of the list, of the snapshot or of the first event may have ended it already, after the snapshot was read.
    if (hasEnded(transfer)) {
      this.#onChange();
      this.#ended.push(transfer);
      this.#trim();

      return;
    }

    let settled = false;

    const stop = transfer.state.subscribe(() => {
      this.#onChange();

      // A listener of the diagnostics may have ended the transfer, and this same call has already seen it end.
      if (settled || !hasEnded(transfer)) {
        return;
      }

      settled = true;
      stop();
      this.#ended.push(transfer);
      this.#trim();
    });
  };

  #trim = () => {
    const dropped = new Set(
      this.#ended.splice(0, Math.max(0, this.#ended.length - this.#history)),
    );

    if (dropped.size === 0) {
      return;
    }

    this.#store.set(
      freezeList(
        this.#store.get().filter((transfer) => !dropped.has(transfer)),
      ),
    );
    this.#onChange();
  };
}
