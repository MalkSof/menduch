// `structuredClone` is available in every runtime engines target (Node >= 17 and
// all modern browsers) but lives in the DOM/Node type libs, which engines do not load.
declare function structuredClone<T>(value: T): T;
