/** The only host primitive required by the portable core beyond ES2022.
 * Modern Node.js and browsers supply structuredClone; callers must use cloneable data. */
declare function structuredClone<T>(value: T): T;
