/** Parsed model ownership is shared by the model painter and paired renderer. Gym bookings are
 * the only lifetime boundary: editor and legacy callers keep their existing cache behavior. */
export interface ModelLease<T> {
  source: T;
  release(): void;
}

interface Entry<T> {
  loading: Promise<T>;
  source?: T;
  users: number;
  retired: boolean;
}

export class ModelLifetime<T extends object> {
  private entries = new Map<string, Entry<T>>();
  private gymPair = new Set<string>();

  constructor(
    private load: (id: string) => Promise<T>,
    private discard: (source: T, others: Iterable<T>) => void
  ) {}

  private entry(id: string): Entry<T> {
    if (!id) throw Error('no model id');
    const existing = this.entries.get(id);
    if (existing) {
      // A new legitimate request can re-use a pending retirement before its last consumer exits.
      existing.retired = false;
      return existing;
    }
    const entry: Entry<T> = {
      users: 0,
      retired: false,
      loading: this.load(id).then(
        (source) => {
          entry.source = source;
          this.reap(id, entry);
          return source;
        },
        (error: unknown) => {
          if (this.entries.get(id) === entry) this.entries.delete(id);
          throw error;
        }
      ),
    };
    this.entries.set(id, entry);
    return entry;
  }

  model = (id: string): Promise<T> => this.entry(id).loading;

  acquire = async (id: string): Promise<ModelLease<T>> => {
    const entry = this.entry(id);
    entry.users++;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      entry.users--;
      this.reap(id, entry);
    };
    try {
      return { source: await entry.loading, release };
    } catch (error) {
      release();
      throw error;
    }
  };

  /** Keep exactly the last valid gym booking's chosen identities warm. No unrelated models are retired. */
  selectGymPair = (ids: readonly string[]): void => {
    const wanted = new Set(ids);
    if (ids.length !== 2 || wanted.size !== 2 || ids.some((id) => !id)) return;
    const previous = this.gymPair;
    this.gymPair = wanted;
    for (const id of wanted) {
      const entry = this.entries.get(id);
      if (entry) entry.retired = false;
    }
    for (const id of previous) {
      if (wanted.has(id)) continue;
      const entry = this.entries.get(id);
      if (!entry) continue;
      entry.retired = true;
      this.reap(id, entry);
    }
  };

  private reap(id: string, entry: Entry<T>): void {
    if (!entry.retired || entry.users || !entry.source || this.entries.get(id) !== entry) return;
    this.entries.delete(id);
    const others = [...this.entries.values()].flatMap(({ source }) => (source ? [source] : []));
    this.discard(entry.source, others);
  }
}
