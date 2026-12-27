type Job = (release: () => void) => Promise<void>;

type TransferQueueOptions = {
  concurrency: number;
  capacity: number;
  onChange: () => void;
};

// Writes run in admission order, at most `concurrency` at once. A slot is
// held until the job releases it or its promise settles, so work a cancelled
// transfer left in flight still counts against the limit.
export class TransferQueue {
  #options: TransferQueueOptions;
  #running = 0;
  #waiting: Job[] = [];

  constructor(options: TransferQueueOptions) {
    this.#options = options;
  }

  // Answers how to leave the queue, or null when it is full. A job a free slot
  // takes on the next turn is not waiting, so it never counts against the capacity.
  enqueue = (job: Job) => {
    const { concurrency, capacity } = this.#options;
    const free = Math.max(0, concurrency - this.#running);

    if (this.#waiting.length >= capacity + free) {
      return null;
    }

    return this.#insert(job, this.#waiting.length);
  };

  // A retry goes to the front and is never refused: it was admitted once already.
  requeue = (job: Job) => this.#insert(job, 0);

  #insert = (job: Job, index: number) => {
    this.#waiting.splice(index, 0, job);
    this.#options.onChange();
    // A job starts on a later turn, never inside the call that queued it.
    queueMicrotask(this.#pump);

    return () => {
      const position = this.#waiting.indexOf(job);

      if (position === -1) {
        return;
      }

      this.#waiting.splice(position, 1);
      this.#options.onChange();
    };
  };

  getLoad = () =>
    Object.freeze({ running: this.#running, waiting: this.#waiting.length });

  #pump = () => {
    while (this.#running < this.#options.concurrency) {
      const job = this.#waiting.shift();

      if (job === undefined) {
        return;
      }

      this.#running += 1;
      this.#options.onChange();

      const release = this.#createRelease();

      job(release).finally(release);
    }
  };

  // Frees one slot once, however often it is called.
  #createRelease = () => {
    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      this.#running -= 1;
      this.#options.onChange();
      this.#pump();
    };
  };
}
