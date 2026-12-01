declare module 'node:module' {
  export function createRequire(url: string): (specifier: string) => unknown
}
