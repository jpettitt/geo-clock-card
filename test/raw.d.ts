// Vite's `?raw` import (file contents as a string), used by tests.
declare module '*?raw' {
  const content: string;
  export default content;
}
