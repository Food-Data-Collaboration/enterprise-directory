/** @ids compared without a trailing slash: the server serves both "services/4" and ".../4/". */
export function idKey(id: string): string {
    return id.replace(/\/+$/, "");
}

/** Models keyed by the @id of the record they were built from. */
export class Lookup<T> {
    #items = new Map<string, T>();

    static of<Data extends { $id: string }, T>(records: readonly Data[], build: (data: Data) => T): Lookup<T> {
        const lookup = new Lookup<T>();
        for (const record of records) lookup.#items.set(idKey(record.$id), build(record));
        return lookup;
    }

    get(id: string | null | undefined): T | null {
        return id ? (this.#items.get(idKey(id)) ?? null) : null;
    }

    /** The models for these ids, in order, without duplicates; unknown ids are skipped. */
    pick(ids: readonly string[]): T[] {
        const keys = new Set(ids.map(idKey));
        return [...keys].flatMap((key) => {
            const item = this.#items.get(key);
            return item === undefined ? [] : [item];
        });
    }

    values(): T[] {
        return [...this.#items.values()];
    }
}
