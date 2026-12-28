/** Compares two secrets in a time that does not tell how much of a guess matched. An unset secret matches nothing. */
export declare function sameSecret(given: string | null | undefined, expected: string | undefined): Promise<boolean>;
